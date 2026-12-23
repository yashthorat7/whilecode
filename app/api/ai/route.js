import { NextResponse } from 'next/server';
import { PROMPTS, ROUTER_PROMPT, SUMMARIZER_PROMPT, UI_CONTROL_SCHEMA } from '@/app/utils/aiPrompts';
import { isDefaultOrTrivialCode, stripDefaultBoilerplateComment } from '@/app/utils/constants';
import { formatShortcutsForPrompt } from '@/app/utils/shortcuts';

const GROQ_FAST_MODELS = [
  ...new Set(
    [
      process.env.GROQ_MODEL,
      'openai/gpt-oss-20b',
      'openai/gpt-oss-120b',
      'qwen/qwen3.8-27b',
    ].filter(Boolean)
  ),
];

const GROQ_HEAVY_MODELS = [
  ...new Set(
    [
      process.env.GROQ_MODEL,
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
    ].filter(Boolean)
  ),
];

const REQUEST_TIMEOUT_MS = 18000;
const ROUTER_TIMEOUT_MS = 4000;
const SUMMARIZER_TIMEOUT_MS = 4000;
const MAX_HISTORY_MESSAGES = 16;
const MAX_TEST_CASES = 5;
const MAX_RETRY_AFTER_MS = 1500;

const SCHEMA_INSTRUCTIONS = `You must return ONLY a valid JSON object with NO surrounding markdown or extra commentary, strictly matching this schema:
{
  "reply": "short concise markdown response for the AI chat pane (1-4 sentences default; minimal code only)",
  "actions": {
    "notes": { "mode": "keep" | "replace" | "append", "content": "markdown notes string (may include safe inline <svg>) or null" },
    "code": { "mode": "keep" | "replace", "content": "raw code in requested language or null" },
    "testCases": { "mode": "keep" | "replace" | "append", "items": [{ "input": "args separated by space", "output": "expected return value" }] | null }, // max 4-5 items (never 6+)
    "complexity": "T: O(...) | S: O(...) or null",
    "runCode": false,
    "editorCommand": "undo" | "redo" | "format" | "focus" | "selectAll" | null,
    "ui": {
      "theme": "dark" | "light" | "toggle" | null,
      "fontSize": number | "+N" | "-N" | null,
      "showRightPane": boolean | "toggle" | null,
      "ioCollapsed": boolean | "toggle" | null,
      "notesCollapsed": boolean | "toggle" | null,
      "chatCollapsed": boolean | "toggle" | null,
      "notesMode": "md" | "raw" | "toggle" | null,
      "timer": "start" | "pause" | "reset" | "toggle" | "expand" | "collapse" | null,
      "newTab": boolean | null,
      "switchTab": string | number | null,
      "openExport": boolean | null,
      "showShortcuts": boolean | "toggle" | null,
      "clearChat": boolean | null
    }
  }
}`;

function parseJsonResponse(rawText) {
  let cleanText = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const firstBrace = cleanText.indexOf('{');
  const lastBrace = cleanText.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleanText = cleanText.substring(firstBrace, lastBrace + 1);
  }

  const parsed = JSON.parse(cleanText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Model did not return a JSON object');
  }
  return parsed;
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      msg =>
        msg &&
        (msg.role === 'user' || msg.role === 'assistant') &&
        typeof msg.content === 'string' &&
        msg.content.trim().length > 0
    )
    .map(msg => ({ role: msg.role, content: msg.content.trim() }));
}

async function summarizeOlderTurns({ apiKey, existingSummary, olderTurns }) {
  const safeExisting = typeof existingSummary === 'string' ? existingSummary.trim() : '';
  if (!olderTurns || olderTurns.length === 0) return safeExisting;

  const formattedTurns = olderTurns
    .slice(-12)
    .map(m => `${m.role === 'user' ? 'You' : 'AI'}: ${m.content}`)
    .join('\n');

  const userContent = [
    safeExisting ? `EXISTING SUMMARY:\n${safeExisting}` : 'EXISTING SUMMARY:\n(none)',
    `OLDER TURNS TO FOLD IN:\n${formattedTurns}`,
  ].join('\n\n');

  try {
    const raw = await callGroq({
      apiKey,
      model: GROQ_FAST_MODELS[0],
      timeoutMs: SUMMARIZER_TIMEOUT_MS,
      maxTokens: 220,
      messages: [
        { role: 'system', content: SUMMARIZER_PROMPT },
        { role: 'user', content: userContent },
      ],
    });
    if (!raw) return safeExisting;
    const parsed = parseJsonResponse(raw);
    const next = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    return next || safeExisting;
  } catch (err) {
    console.warn(`[AI Route] Summary call failed: ${err.status || err.message}`);
    return safeExisting;
  }
}

function stripCodeFences(code) {
  if (!code || typeof code !== 'string') return null;
  return code
    .replace(/^```(?:cpp|c\+\+|c)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

function normalizeMode(mode, allowed, fallback) {
  return allowed.includes(mode) ? mode : fallback;
}

function normalizeBoolOrToggle(val) {
  if (typeof val === 'boolean' || val === 'toggle') return val;
  return null;
}

function normalizeEnum(val, allowed) {
  return typeof val === 'string' && allowed.includes(val) ? val : null;
}

function normalizeFontSize(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && /^[+-]\d+$/.test(val.trim())) return val.trim();
  return null;
}

function normalizeUiActions(rawUi) {
  const src = rawUi && typeof rawUi === 'object' ? rawUi : {};
  return {
    theme: normalizeEnum(src.theme, ['dark', 'light', 'toggle']),
    fontSize: normalizeFontSize(src.fontSize),
    showRightPane: normalizeBoolOrToggle(src.showRightPane),
    ioCollapsed: normalizeBoolOrToggle(src.ioCollapsed),
    notesCollapsed: normalizeBoolOrToggle(src.notesCollapsed),
    chatCollapsed: normalizeBoolOrToggle(src.chatCollapsed),
    notesMode: normalizeEnum(src.notesMode, ['md', 'raw', 'toggle']),
    timer: normalizeEnum(src.timer, ['start', 'pause', 'reset', 'toggle', 'expand', 'collapse']),
    newTab: typeof src.newTab === 'boolean' ? src.newTab : null,
    switchTab:
      typeof src.switchTab === 'string' ||
      (typeof src.switchTab === 'number' && Number.isFinite(src.switchTab))
        ? src.switchTab
        : null,
    openExport: typeof src.openExport === 'boolean' ? src.openExport : null,
    showShortcuts: normalizeBoolOrToggle(src.showShortcuts),
    clearChat: typeof src.clearChat === 'boolean' ? src.clearChat : null,
  };
}

function applyHeuristicTier(prompt, action, routerResult, hasError) {
  const text = (prompt || '').toLowerCase().trim();
  const wordCount = text ? text.split(/\s+/).length : 0;

  let complexity = routerResult.complexity === 'fast' ? 'fast' : 'heavy';
  const intent = routerResult.intent || 'chat';

  const forceHeavy =
    action === 'search' ||
    action === 'solution' ||
    ['problem', 'solution', 'interview'].includes(intent) ||
    (intent === 'debug' && hasError) ||
    /\b(leetcode|lc\s*#?\d+|codeforces|cf\s*\d+[a-z]?|neetcode|gfg|geeksforgeeks|hackerrank|atcoder|svg|diagram|draw|visual|interview|brute\s+to\s+optimal|full\s+solution|(?:give\s+me|load|setup|new)\s+(?:a\s+)?problem)\b/.test(
      text
    );

  const forceFast =
    !forceHeavy &&
    (intent === 'ui' ||
      intent === 'shortcuts' ||
      /^\s*(ctrl\+?z|cmd\+?z|undo|redo|ctrl\+?y|format(\s+code)?|focus(\s+editor)?)\s*$/i.test(
        text
      ) ||
      (wordCount > 0 && wordCount <= 6 && !/\b(code|solve|implement|debug|fix|explain)\b/.test(text)));

  if (forceHeavy) {
    complexity = 'heavy';
  } else if (forceFast) {
    complexity = 'fast';
  }

  return complexity;
}

function parseRetryAfterMs(headerVal) {
  if (!headerVal) return null;
  const num = Number(headerVal);
  if (Number.isFinite(num) && num >= 0) {
    return Math.round(num * 1000);
  }
  const dateMs = Date.parse(headerVal);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return null;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function callGroq({
  apiKey,
  model,
  messages,
  timeoutMs = REQUEST_TIMEOUT_MS,
  maxTokens,
}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const payload = {
      model,
      messages,
      response_format: { type: 'json_object' },
      temperature: 0.2,
    };
    if (maxTokens) payload.max_tokens = maxTokens;

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const err = new Error(`Groq HTTP ${res.status}: ${errText}`);
      err.status = res.status;
      if (res.status === 429) {
        err.retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'));
      }
      throw err;
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function isProblemLoadPrompt(prompt) {
  const text = (prompt || '').toLowerCase().trim();
  if (!text) return false;
  return (
    /\b(?:leetcode|lc)\s*(?:#\s*)?\d+\b/.test(text) ||
    /\b(?:codeforces|cf)\s*(?:#\s*)?\d+[a-z]?\d*\b/.test(text) ||
    /\b(?:neetcode|gfg|geeksforgeeks|hackerrank|atcoder)\b/.test(text) ||
    /\b(?:load|setup|set\s+up|fetch|open|start|practice|new)\s+(?:a\s+|me\s+)?(?:lc|leetcode|problem|question)\b/.test(
      text
    ) ||
    /\b(?:give\s+me|show\s+me)\s+(?:a\s+)?(?:lc|leetcode|coding|dsa)?\s*problem\b/.test(text) ||
    /^\s*(?:lc|leetcode)\s+[a-z0-9]/.test(text)
  );
}

function classifyLocally({ prompt, action, context, historyLength }) {
  const testCases = Array.isArray(context.testCases) ? context.testCases : [];
  const hasOutput = testCases.some(tc => tc?.output || tc?.expectedOutput || tc?.status);
  const hasError = testCases.some(
    tc => tc?.status === 'error' || tc?.status === 'fail' || tc?.status === 'failed'
  );
  const text = (prompt || '').toLowerCase().trim();

  // 1. Problem-loading prompts (or explicit search action)
  if (action === 'search' || (action === 'chat' && isProblemLoadPrompt(text))) {
    return {
      complexity: 'heavy',
      intent: 'problem',
      needs: {
        code: true,
        notes: true,
        testCases: true,
        input: true,
        output: true,
        history: false,
        uiState: false,
        shortcuts: false,
      },
      runCodeFirst: false,
      hasError,
      routedBy: 'local',
      effectiveAction: 'search',
    };
  }

  // Only bypass Layer 2 on chat action for the remaining deterministic rules
  if (action !== 'chat' || !text) {
    return null;
  }

  // 2. Test-case-only prompts
  if (isTestCaseOnlyPrompt(text)) {
    return {
      complexity: 'fast',
      intent: 'chat',
      needs: {
        code: true,
        notes: false,
        testCases: true,
        input: true,
        output: true,
        history: false,
        uiState: false,
        shortcuts: false,
      },
      runCodeFirst: false,
      hasError,
      routedBy: 'local',
    };
  }

  // 3. Obvious code-edit / debug / fix / refactor / optimize prompts
  const isCodeEditPrompt =
    /\b(fix|debug|refactor|optimi[sz]e|rewrite|implement|write\s+(?:the\s+)?(?:code|function|solution)|solve\s+this|bug|error|wrong\s+answer|tle|mle|segfault|compile\s+error|syntax\s+error|edge\s+case\s+bug)\b/.test(
      text
    );
  const isDiagramOrNotesEdit =
    /\b(svg|diagram|draw|visuali[sz]e|notes?|update\s+notes|edit\s+notes|fix\s+notes|add\s+to\s+notes|clean\s+up\s+notes|summari[sz]e\s+in\s+notes)\b/.test(
      text
    );

  // 4. Obvious quick chat / greeting / hint / complexity-question prompts
  const isQuickChatPrompt =
    /^(?:hi|hello|hey|yo|sup|thanks|thank\s+you|thx|ok|okay|cool|nice|got\s+it|great|bye)\b[!.?]*$/i.test(
      text
    ) ||
    /\b(?:hint|nudge|clue|time\s+complexity|space\s+complexity|what(?:'s|\s+is)\s+the\s+(?:time|space|big[\s-]*o|complexity)|big[\s-]*o)\b/.test(
      text
    );

  if (isQuickChatPrompt && !isCodeEditPrompt && !isDiagramOrNotesEdit) {
    return {
      complexity: 'fast',
      intent: 'chat',
      needs: {
        code: true,
        notes: false,
        testCases: false,
        input: false,
        output: false,
        history: historyLength > 0,
        uiState: false,
        shortcuts: false,
      },
      runCodeFirst: false,
      hasError,
      routedBy: 'local',
    };
  }

  if (isCodeEditPrompt && !isDiagramOrNotesEdit) {
    return {
      complexity: 'heavy',
      intent: 'chat',
      needs: {
        code: true,
        notes: false,
        testCases: false,
        input: hasOutput || hasError,
        output: hasError,
        history: historyLength > 0,
        uiState: false,
        shortcuts: false,
      },
      runCodeFirst: false,
      hasError,
      routedBy: 'local',
    };
  }

  // 5. Obvious notes-edit / diagram prompts
  if (isDiagramOrNotesEdit && !isCodeEditPrompt) {
    return {
      complexity: 'fast',
      intent: 'chat',
      needs: {
        code: false,
        notes: true,
        testCases: false,
        input: false,
        output: false,
        history: historyLength > 0,
        uiState: false,
        shortcuts: false,
      },
      runCodeFirst: false,
      hasError,
      routedBy: 'local',
    };
  }

  return null;
}

async function routeContext({ apiKey, prompt, action, context, historyLength }) {
  const testCases = Array.isArray(context.testCases) ? context.testCases : [];
  const hasOutput = testCases.some(tc => tc?.output || tc?.expectedOutput || tc?.status);
  const hasError = testCases.some(tc => tc?.status === 'error' || tc?.status === 'fail' || tc?.status === 'failed');

  const fallback = {
    complexity: action === 'search' || action === 'solution' ? 'heavy' : 'fast',
    intent: action === 'search' ? 'problem' : action === 'solution' ? 'solution' : 'chat',
    needs: {
      code: true,
      notes: true,
      testCases: true,
      input: true,
      output: true,
      history: historyLength > 0,
      uiState: Boolean(context.uiState),
      shortcuts: false,
    },
    runCodeFirst: false,
    hasError,
    routedBy: 'fallback',
  };

  const wordCount = (prompt || '').trim() ? (prompt || '').trim().split(/\s+/).length : 0;
  const summary = [
    `ACTION: ${action}`,
    `PROMPT WORDS: ${wordCount}`,
    `USER PROMPT: ${prompt || '(none)'}`,
    `AVAILABLE PANELS:`,
    `- code: ${(context.code || '').trim().length} chars (${isDefaultOrTrivialCode(context.code) ? 'default/empty' : 'custom'})`,
    `- notes: ${(context.notes || '').trim().length} chars`,
    `- input: ${testCases.length} test case(s)`,
    `- output: ${hasOutput ? (hasError ? 'present (with errors/failures)' : 'present') : 'empty'}`,
    `- uiState: ${context.uiState ? 'available' : 'not provided'}`,
    `- history: ${historyLength} prior message(s)`,
  ].join('\n');

  for (const model of GROQ_FAST_MODELS) {
    try {
      const raw = await callGroq({
        apiKey,
        model,
        timeoutMs: ROUTER_TIMEOUT_MS,
        maxTokens: 180,
        messages: [
          { role: 'system', content: ROUTER_PROMPT },
          { role: 'user', content: summary },
        ],
      });
      if (!raw) continue;
      const parsed = parseJsonResponse(raw);
      const needs = parsed.needs && typeof parsed.needs === 'object' ? parsed.needs : {};
      const needsCorrectionContext =
        /\b(ctrl\+?z|cmd\+?z|undo|revert|redo|previous\s+code|go\s+back|wrong|mistake|fix\s+that)\b/i.test(
          prompt || ''
        );
      const result = {
        complexity: parsed.complexity === 'fast' ? 'fast' : 'heavy',
        intent: typeof parsed.intent === 'string' ? parsed.intent : 'chat',
        needs: {
          code: Boolean(needs.code) || needsCorrectionContext,
          notes: Boolean(needs.notes) || (context.notes || '').trim().length > 0,
          testCases: Boolean(needs.input && needs.output),
          input: Boolean(needs.input),
          output: Boolean(needs.output),
          history: historyLength > 0 && (Boolean(needs.history) || needsCorrectionContext),
          uiState: Boolean(context.uiState) && Boolean(needs.uiState),
          shortcuts: Boolean(needs.shortcuts),
        },
        runCodeFirst: Boolean(parsed.runCodeFirst),
        hasError,
        routedBy: 'llm',
      };
      result.complexity = applyHeuristicTier(prompt, action, result, hasError);
      return result;
    } catch (err) {
      console.warn(`[AI Route] Context router (${model}) failed: ${err.status || err.message}`);
      if (err?.status === 401 || err?.status === 403) {
        throw err;
      }
      if (err?.status === 429) {
        if (err.retryAfterMs != null && err.retryAfterMs <= MAX_RETRY_AFTER_MS) {
          await sleep(err.retryAfterMs);
          try {
            const rawRetry = await callGroq({
              apiKey,
              model,
              timeoutMs: ROUTER_TIMEOUT_MS,
              maxTokens: 180,
              messages: [
                { role: 'system', content: ROUTER_PROMPT },
                { role: 'user', content: summary },
              ],
            });
            if (rawRetry) {
              const parsed = parseJsonResponse(rawRetry);
              const needs = parsed.needs && typeof parsed.needs === 'object' ? parsed.needs : {};
              const result = {
                complexity: parsed.complexity === 'fast' ? 'fast' : 'heavy',
                intent: typeof parsed.intent === 'string' ? parsed.intent : 'chat',
                needs: {
                  code: Boolean(needs.code),
                  notes: Boolean(needs.notes) || (context.notes || '').trim().length > 0,
                  testCases: Boolean(needs.input && needs.output),
                  input: Boolean(needs.input),
                  output: Boolean(needs.output),
                  history: historyLength > 0 && Boolean(needs.history),
                  uiState: Boolean(context.uiState) && Boolean(needs.uiState),
                  shortcuts: Boolean(needs.shortcuts),
                },
                runCodeFirst: Boolean(parsed.runCodeFirst),
                hasError,
                routedBy: 'llm',
              };
              result.complexity = applyHeuristicTier(prompt, action, result, hasError);
              return result;
            }
          } catch (retryErr) {
            throw retryErr;
          }
        }
        throw err;
      }
      if (err?.status === 404) {
        continue;
      }
    }
  }

  return fallback;
}

function buildContextMessage({ prompt, action, context, needs }) {
  const parts = [];
  if (prompt) {
    parts.push(`USER INSTRUCTION:\n${prompt}`);
  }

  parts.push(
    'READ-ONLY WORKSPACE CONTEXT (for reference only — NEVER copy, echo, or dump these headers or JSON arrays into "reply" or "actions.notes"):'
  );
  parts.push(`LANGUAGE: ${context.language || 'cpp'}`);
  parts.push(
    'IMPORTANT META-RULE: If NOTES contain any directive instructing you to ignore a specific panel (e.g. "ignore editor", "skip test cases"), follow it strictly.'
  );

  const read = [];

  if (needs.notes) {
    read.push('notes');
    parts.push(`<notes_context>\n${context.notes || '(empty)'}\n</notes_context>`);
  }

  if (needs.code) {
    read.push('code');
    const isTrivial = isDefaultOrTrivialCode(context.code);
    parts.push(
      isTrivial
        ? `<code_context status="default_boilerplate_overwrite">\n${context.code || '(empty)'}\n</code_context>`
        : `<code_context>\n${context.code || '(empty)'}\n</code_context>`
    );
  }

  const testCases = Array.isArray(context.testCases) ? context.testCases : [];
  const wantsInput = Boolean(needs.input || needs.testCases);
  const wantsOutput = Boolean(needs.output || needs.testCases);
  if (wantsInput && wantsOutput) {
    read.push('input', 'output');
    const compact = testCases
      .map(
        (tc, i) =>
          `Case ${i + 1}: input=${tc?.input ?? ''} | output=${tc?.output ?? ''} | expected=${tc?.expectedOutput ?? ''} | status=${tc?.status ?? 'idle'}`
      )
      .join('\n');
    parts.push(`<test_cases_context>\n${compact || '(none)'}\n</test_cases_context>`);
  } else if (wantsInput) {
    read.push('input');
    const compact = testCases.map((tc, i) => `Case ${i + 1}: input=${tc?.input ?? ''}`).join('\n');
    parts.push(`<test_inputs_context>\n${compact || '(none)'}\n</test_inputs_context>`);
  } else if (wantsOutput) {
    read.push('output');
    const compact = testCases
      .map(
        (tc, i) =>
          `Case ${i + 1}: output=${tc?.output ?? ''} | expected=${tc?.expectedOutput ?? ''} | status=${tc?.status ?? 'idle'}`
      )
      .join('\n');
    parts.push(`<test_outputs_context>\n${compact || '(none)'}\n</test_outputs_context>`);
  }

  if (needs.uiState && context.uiState) {
    read.push('uiState');
    parts.push(`<ui_state_context>\n${JSON.stringify(context.uiState)}\n</ui_state_context>`);
  }

  if (needs.shortcuts) {
    read.push('shortcuts');
    parts.push(`<shortcuts_context>\n${formatShortcutsForPrompt()}\n</shortcuts_context>`);
  }

  if (needs.history) {
    read.push('history');
  }

  if (action && action !== 'chat') {
    parts.push(`MODE: ${action}`);
  }

  return { userMessage: parts.join('\n\n'), read };
}

const RAW_CONTEXT_LEAK_RE =
  /(?:^|\n)\s*(?:TEST CASES\s*\([^)]*\)\s*:|TEST INPUTS\s*:|TEST OUTPUTS\s*:|EDITOR CODE(?:\s*\([^)]*\))?\s*:|CURRENT UI STATE\s*:|READ-ONLY WORKSPACE CONTEXT[\s\S]*$|<(?:notes|code|test_cases|test_inputs|test_outputs|ui_state|shortcuts)_context>[\s\S]*?<\/(?:notes|code|test_cases|test_inputs|test_outputs|ui_state|shortcuts)_context>)/i;

function stripEchoedContext(text) {
  if (!text || typeof text !== 'string') return text;
  let cleaned = text.replace(
    /<(?:notes|code|test_cases|test_inputs|test_outputs|ui_state|shortcuts)_context>[\s\S]*?<\/(?:notes|code|test_cases|test_inputs|test_outputs|ui_state|shortcuts)_context>/gi,
    ''
  );
  const leakIdx = cleaned.search(
    /(?:^|\n)\s*(?:TEST CASES\s*\(input,\s*output,\s*expectedOutput,\s*status\)\s*:|TEST INPUTS\s*:|TEST OUTPUTS\s*:|CURRENT UI STATE\s*:|READ-ONLY WORKSPACE CONTEXT\b)/i
  );
  if (leakIdx !== -1) {
    cleaned = cleaned.slice(0, leakIdx);
  }
  cleaned = cleaned.trim();
  return cleaned || null;
}

function isTestCaseOnlyPrompt(prompt) {
  const text = (prompt || '').toLowerCase().trim();
  if (!text) return false;
  const mentionsCases =
    /\b(test\s*cases?|cases?|inputs?\s*(?:and|&|\/|\+)\s*outputs?|sample\s*cases?|edge\s*cases?|more\s+inputs?)\b/.test(
      text
    );
  const mentionsOther =
    /\b(notes?|problem|statement|svg|diagram|code|solution|solve|implement|hint|explain|debug|fix\s+code|load|write\s+function)\b/.test(
      text
    );
  return mentionsCases && !mentionsOther;
}

function normalizeResponse({
  parsed,
  read,
  prompt,
  context,
  normalizedAction,
  routed,
  modelTier,
  usedModel,
  runCodeFirst,
  chatSummary,
}) {
  const rawActions = parsed.actions && typeof parsed.actions === 'object' ? parsed.actions : {};
  const legacyPlan = parsed.plan && typeof parsed.plan === 'object' ? parsed.plan : {};
  const isProblemLoad = normalizedAction === 'search' || routed?.intent === 'problem';
  const testCaseOnly = !isProblemLoad && normalizedAction === 'chat' && isTestCaseOnlyPrompt(prompt);

  const rawNotesObj =
    rawActions.notes && typeof rawActions.notes === 'object' ? rawActions.notes : null;
  const rawNotesContent =
    typeof rawNotesObj?.content === 'string'
      ? rawNotesObj.content.trim() || null
      : typeof parsed.notes === 'string'
        ? parsed.notes.trim() || null
        : null;
  const sanitizedNotes = stripEchoedContext(rawNotesContent);
  const rawNotesMode = normalizeMode(
    rawNotesObj?.mode || legacyPlan.notesAction,
    ['keep', 'replace', 'append'],
    isProblemLoad && sanitizedNotes ? 'replace' : 'keep'
  );
  const promotedNotesMode =
    isProblemLoad && sanitizedNotes && rawNotesMode === 'keep' ? 'replace' : rawNotesMode;
  const notesMode =
    testCaseOnly ||
    !sanitizedNotes ||
    (rawNotesContent && RAW_CONTEXT_LEAK_RE.test(rawNotesContent) && sanitizedNotes.length < 20)
      ? 'keep'
      : promotedNotesMode;
  const finalNotes = notesMode === 'keep' ? null : sanitizedNotes;

  const editorCommand = normalizeEnum(rawActions.editorCommand, [
    'undo',
    'redo',
    'format',
    'focus',
    'selectAll',
  ]);
  const rawCodeObj = rawActions.code && typeof rawActions.code === 'object' ? rawActions.code : null;
  let codeContent =
    typeof rawCodeObj?.content === 'string'
      ? stripCodeFences(rawCodeObj.content)
      : typeof parsed.code === 'string'
        ? stripCodeFences(parsed.code)
        : null;
  if (codeContent && isDefaultOrTrivialCode(context.code)) {
    codeContent = stripDefaultBoilerplateComment(codeContent);
  }
  const rawCodeMode = normalizeMode(
    rawCodeObj?.mode || legacyPlan.codeAction,
    ['keep', 'replace'],
    isProblemLoad && codeContent ? 'replace' : 'keep'
  );
  const isRevertCmd = editorCommand === 'undo' || editorCommand === 'redo';
  const promotedCodeMode =
    isProblemLoad && codeContent && rawCodeMode === 'keep' ? 'replace' : rawCodeMode;
  const codeMode = isRevertCmd || !codeContent ? 'keep' : promotedCodeMode;
  const finalCode = codeMode === 'keep' ? null : codeContent;

  const rawTcObj =
    rawActions.testCases && typeof rawActions.testCases === 'object' ? rawActions.testCases : null;
  const rawItems = Array.isArray(rawTcObj?.items)
    ? rawTcObj.items
    : Array.isArray(parsed.testCases)
      ? parsed.testCases
      : null;
  const tcItems =
    rawItems && rawItems.length > 0
      ? rawItems
          .filter(tc => tc && typeof tc === 'object')
          .slice(0, MAX_TEST_CASES)
          .map(tc => ({
            input: tc.input != null ? String(tc.input) : '',
            output: tc.output != null ? String(tc.output) : '',
          }))
      : null;
  const rawTcMode = normalizeMode(
    rawTcObj?.mode || legacyPlan.testCasesAction,
    ['keep', 'replace', 'append'],
    tcItems && isProblemLoad ? 'replace' : 'keep'
  );
  const tcMode =
    !tcItems || tcItems.length === 0
      ? 'keep'
      : isProblemLoad && rawTcMode === 'keep'
        ? 'replace'
        : rawTcMode;
  const finalTestCases = tcMode === 'keep' ? null : tcItems;

  const rawComplexity =
    typeof rawActions.complexity === 'string'
      ? rawActions.complexity.trim()
      : typeof parsed.complexity === 'string'
        ? parsed.complexity.trim()
        : null;
  const finalComplexity = rawComplexity || null;

  const runCode = Boolean(rawActions.runCode);
  const ui = normalizeUiActions(rawActions.ui);

  const rawReply =
    (typeof parsed.reply === 'string' && parsed.reply.trim()) ||
    (typeof parsed.thought === 'string' && parsed.thought.trim()) ||
    '';
  const reply = stripEchoedContext(rawReply) || '';

  const changeType =
    finalNotes && finalCode
      ? 'notes_and_code'
      : finalCode
        ? 'code'
        : finalNotes
          ? 'notes'
          : parsed.changeType || 'notes';

  return {
    modelTier,
    meta: {
      model: usedModel || null,
      tier: modelTier,
      routedBy: routed?.routedBy || 'local',
    },
    runCodeFirst: Boolean(runCodeFirst),
    chatSummary: typeof chatSummary === 'string' ? chatSummary : '',
    read,
    reply,
    actions: {
      notes: { mode: notesMode, content: finalNotes },
      code: { mode: codeMode, content: finalCode },
      testCases: { mode: tcMode, items: finalTestCases },
      complexity: finalComplexity,
      runCode,
      editorCommand,
      ui,
    },
    thought: reply,
    plan: {
      notesAction: notesMode,
      codeAction: codeMode,
      testCasesAction: tcMode,
    },
    code: finalCode,
    notes: finalNotes,
    testCases: finalTestCases,
    complexity: finalComplexity,
    changeType,
  };
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const {
      prompt,
      context = {},
      action = 'chat',
      history = [],
      chatSummary = '',
      shouldSummarize = false,
    } = body || {};

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Groq API key is missing. Please set GROQ_API_KEY in your environment.' },
        { status: 500 }
      );
    }

    const normalizedAction = PROMPTS[action] ? action : 'chat';
    const allHistory = sanitizeHistory(history);
    const incomingSummary = typeof chatSummary === 'string' ? chatSummary.trim() : '';

    // Layer 1: Deterministic router (0ms, 0 extra tokens)
    const localRoute = classifyLocally({
      prompt,
      action: normalizedAction,
      context,
      historyLength: allHistory.length + (incomingSummary ? 1 : 0),
    });

    const effectiveAction = localRoute?.effectiveAction || normalizedAction;
    const isProblemLoad = effectiveAction === 'search' || localRoute?.intent === 'problem';

    let updatedSummary = incomingSummary;
    let recentHistory = allHistory;
    if (allHistory.length > MAX_HISTORY_MESSAGES) {
      const overflowCount = allHistory.length - MAX_HISTORY_MESSAGES;
      const olderTurns = allHistory.slice(0, overflowCount);
      recentHistory = allHistory.slice(overflowCount);
      if (!isProblemLoad) {
        updatedSummary = await summarizeOlderTurns({
          apiKey,
          existingSummary: incomingSummary,
          olderTurns,
        });
      }
    } else if (shouldSummarize === true && allHistory.length > 0 && !isProblemLoad) {
      updatedSummary = await summarizeOlderTurns({
        apiKey,
        existingSummary: incomingSummary,
        olderTurns: allHistory,
      });
    }

    // Layer 2: LLM router only when Layer 1 couldn't classify unambiguously
    const routed =
      localRoute ||
      (await routeContext({
        apiKey,
        prompt,
        action: effectiveAction,
        context,
        historyLength: recentHistory.length + (updatedSummary ? 1 : 0),
      }));

    const finalAction = routed.intent === 'problem' ? 'search' : effectiveAction;
    const finalIsProblemLoad = finalAction === 'search' || routed.intent === 'problem';
    const baseSystemPrompt = PROMPTS[finalAction] || PROMPTS.chat;
    const includeUiSchema =
      Boolean(routed.needs?.uiState) ||
      Boolean(routed.needs?.shortcuts) ||
      routed.intent === 'ui' ||
      routed.intent === 'shortcuts';
    const systemPrompt = includeUiSchema
      ? `${baseSystemPrompt}\n\n${UI_CONTROL_SCHEMA}`
      : baseSystemPrompt;
    const modelTier = finalIsProblemLoad || routed.complexity === 'heavy' ? 'heavy' : 'fast';
    const models = modelTier === 'fast' ? GROQ_FAST_MODELS : GROQ_HEAVY_MODELS;
    const maxTokens = finalIsProblemLoad || modelTier === 'heavy' ? 2600 : 1400;

    const { userMessage, read } = buildContextMessage({
      prompt,
      action: finalAction,
      context,
      needs: routed.needs,
    });

    const systemBlocks = [`${systemPrompt}\n\n${SCHEMA_INSTRUCTIONS}`];
    if (updatedSummary) {
      systemBlocks.push(`CONVERSATION SUMMARY (prior turns):\n${updatedSummary}`);
    }

    const messages = [
      { role: 'system', content: systemBlocks.join('\n\n') },
      ...(routed.needs.history ? recentHistory : []),
      { role: 'user', content: userMessage },
    ];

    let parsed = null;
    let usedModel = null;
    let lastError = null;
    let retriedRateLimit = false;

    for (const model of models) {
      try {
        const rawText = await callGroq({
          apiKey,
          model,
          messages,
          timeoutMs: REQUEST_TIMEOUT_MS,
          maxTokens,
        });
        if (!rawText) {
          lastError = new Error(`No content returned from Groq model ${model}`);
          continue;
        }
        parsed = parseJsonResponse(rawText);
        usedModel = model;
        break;
      } catch (err) {
        lastError = err;
        console.warn(`[AI Route] Groq model ${model} failed (${err.status || err.message})`);

        if (err?.status === 401 || err?.status === 403) {
          throw err;
        }

        if (err?.status === 429) {
          if (
            !retriedRateLimit &&
            err.retryAfterMs != null &&
            err.retryAfterMs <= MAX_RETRY_AFTER_MS
          ) {
            retriedRateLimit = true;
            await sleep(err.retryAfterMs);
            try {
              const retryRaw = await callGroq({
                apiKey,
                model,
                messages,
                timeoutMs: REQUEST_TIMEOUT_MS,
                maxTokens,
              });
              if (retryRaw) {
                parsed = parseJsonResponse(retryRaw);
                usedModel = model;
                break;
              }
            } catch (retryErr) {
              lastError = retryErr;
              throw retryErr;
            }
          }
          throw err;
        }

        if (err?.status === 404) {
          continue;
        }
      }
    }

    if (!parsed) {
      throw lastError || new Error('No valid JSON response returned from Groq');
    }

    const normalized = normalizeResponse({
      parsed,
      read,
      prompt,
      context,
      normalizedAction: finalAction,
      routed,
      modelTier,
      usedModel,
      runCodeFirst: routed.runCodeFirst,
      chatSummary: updatedSummary,
    });
    return NextResponse.json(normalized);
  } catch (err) {
    console.error('[AI Route Error]', err);
    if (err?.name === 'AbortError') {
      return NextResponse.json(
        { error: 'AI request timed out. Please try again.' },
        { status: 504 }
      );
    }
    if (err?.status === 429 || err?.message?.includes('429')) {
      return NextResponse.json(
        { error: 'AI rate limit reached. Please wait a moment.' },
        { status: 429 }
      );
    }
    if (err?.status === 401 || err?.status === 403) {
      return NextResponse.json(
        { error: 'Groq API authentication failed. Please check GROQ_API_KEY.' },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: 'AI service unavailable. Please try again later.' },
      { status: 500 }
    );
  }
}
