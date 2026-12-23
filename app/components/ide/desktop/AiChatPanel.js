'use client';

import { useState, useRef, useEffect } from 'react';
import { Eraser } from 'lucide-react';
import Panel from '../../ui/Panel';

function renderChatInline(text, keyPrefix = 'ci') {
  if (!text) return null;
  const parts = [];
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key}
          className="rounded px-1 font-mono"
          style={{
            fontSize: 'inherit',
            color: 'var(--text-primary)',
            backgroundColor: 'color-mix(in srgb, var(--text-primary) 6%, transparent)',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      parts.push(token);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderChatBody(content, isUser, isError, fontSize, keyPrefix = 'cb') {
  if (!content) return null;
  if (isUser || isError) {
    return <span>{content}</span>;
  }

  const segments = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const textPart = content.slice(lastIndex, match.index);
      segments.push(
        <span key={`${keyPrefix}-t-${idx++}`} className="whitespace-pre-wrap">
          {renderChatInline(textPart, `${keyPrefix}-ti-${idx}`)}
        </span>
      );
    }
    const codeText = (match[2] || '').replace(/\n$/, '');
    segments.push(
      <pre
        key={`${keyPrefix}-c-${idx++}`}
        className="chat-code-block"
        style={{
          fontSize,
          color: 'var(--text-primary)',
          lineHeight: 1.6,
        }}
      >
        {codeText}
      </pre>
    );
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    const rest = content.slice(lastIndex);
    segments.push(
      <span key={`${keyPrefix}-r-${idx++}`} className="whitespace-pre-wrap">
        {renderChatInline(rest, `${keyPrefix}-ri-${idx}`)}
      </span>
    );
  }

  return segments;
}

export default function AiChatPanel({
  messages = [],
  onSend,
  onClear,
  loading,
  aiError,
  fontSize = 14,
  isCollapsed,
  onToggleCollapse,
  composerRef,
}) {
  const [input, setInput] = useState('');
  const endRef = useRef(null);
  const internalRef = useRef(null);
  const inputRef = composerRef || internalRef;
  const historyIdxRef = useRef(-1);
  const draftRef = useRef('');

  const getUserHistory = () =>
    messages
      .filter(m => m.role === 'user' && typeof m.content === 'string' && m.content.trim())
      .map(m => m.content)
      .reverse();

  useEffect(() => {
    if (!isCollapsed && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, loading, aiError, isCollapsed]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input, inputRef]);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput('');
    historyIdxRef.current = -1;
    draftRef.current = '';
    onSend(trimmed);
  };

  return (
    <Panel
      data-font-panel="ai"
      className="flex-1"
      header={
        <button type="button" onClick={onToggleCollapse} className="uppercase outline-none">
          AI
        </button>
      }
      actions={
        !isCollapsed && messages.length > 0 ? (
          <button type="button" onClick={onClear} className="icon-btn" title="Clear">
            <Eraser className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        ) : null
      }
    >
      {!isCollapsed && (
        <div
          className="panel-list select-text"
          onClick={e => {
            if (e.target === e.currentTarget) {
              inputRef.current?.focus();
            }
          }}
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id || idx}
                className="px-[0.5em] py-[0.65em] font-mono break-words"
                style={{ fontSize, lineHeight: 1.6 }}
              >
                <span style={{ color: 'var(--c-success)' }}>{isUser ? 'You: ' : 'AI: '}</span>
                <span style={{ color: msg.isError ? 'var(--c-error)' : 'var(--text-chat-body)' }}>
                  {renderChatBody(msg.content, isUser, msg.isError, fontSize, `msg-${idx}`)}
                </span>
              </div>
            );
          })}

          {loading && (
            <div
              className="animate-pulse px-[0.5em] py-[0.65em] font-mono"
              style={{ fontSize, lineHeight: 1.6 }}
            >
              <span style={{ color: 'var(--c-success)' }}>AI: </span>
              <span style={{ color: 'var(--text-chat-body)' }}>...</span>
            </div>
          )}

          {aiError && messages[messages.length - 1]?.content !== aiError && (
            <div
              className="px-[0.5em] py-[0.65em] font-mono"
              style={{ fontSize, lineHeight: 1.6, color: 'var(--c-error)' }}
            >
              Error: {aiError}
            </div>
          )}

          <div
            className="flex min-h-[2.2em] cursor-text items-start px-[0.5em] py-[0.65em] font-mono"
            style={{ fontSize, lineHeight: 1.6 }}
            onClick={() => inputRef.current?.focus()}
          >
            <span
              className="shrink-0 select-none"
              style={{ color: 'var(--c-success)' }}
              aria-hidden="true"
            >
              You:&nbsp;
            </span>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => {
                historyIdxRef.current = -1;
                setInput(e.target.value);
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                  return;
                }
                const el = e.currentTarget;
                if (e.key === 'ArrowUp') {
                  if (input.slice(0, el.selectionStart).includes('\n')) return;
                  const history = getUserHistory();
                  if (history.length === 0) return;
                  if (historyIdxRef.current === -1) draftRef.current = input;
                  const nextIdx = Math.min(historyIdxRef.current + 1, history.length - 1);
                  if (nextIdx === historyIdxRef.current && historyIdxRef.current !== -1) return;
                  e.preventDefault();
                  historyIdxRef.current = nextIdx;
                  const nextText = history[nextIdx];
                  setInput(nextText);
                  requestAnimationFrame(() => {
                    el.setSelectionRange(nextText.length, nextText.length);
                  });
                } else if (e.key === 'ArrowDown' && historyIdxRef.current !== -1) {
                  if (input.slice(el.selectionEnd).includes('\n')) return;
                  e.preventDefault();
                  const history = getUserHistory();
                  const nextIdx = historyIdxRef.current - 1;
                  historyIdxRef.current = nextIdx;
                  const nextText = nextIdx === -1 ? draftRef.current : history[nextIdx];
                  setInput(nextText);
                  requestAnimationFrame(() => {
                    el.setSelectionRange(nextText.length, nextText.length);
                  });
                }
              }}
              rows={1}
              spellCheck={false}
              disabled={!!loading}
              placeholder="..."
              aria-label="Message AI"
              style={{ fontSize, lineHeight: 1.6, color: 'var(--text-primary)' }}
              className="max-h-[120px] min-h-[1.6em] w-full resize-none bg-transparent font-mono outline-none placeholder:text-zinc-500 placeholder:opacity-40"
            />
          </div>
          <div ref={endRef} />
        </div>
      )}
    </Panel>
  );
}
