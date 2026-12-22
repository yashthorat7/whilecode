import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LANGUAGE_MAP } from '@/app/utils/languageMap';

const DEFAULT_HOST = 'ce.judge0.com';
const JUDGE0_API_HOST = process.env.JUDGE0_API_HOST || DEFAULT_HOST;
const JUDGE0_API_KEY = process.env.JUDGE0_API_KEY;

const JUDGE0_TIMEOUT_MS = 12000;
const LOCAL_COMPILE_TIMEOUT_MS = 10000;
const LOCAL_RUN_TIMEOUT_MS = 5000;
const LOCAL_MAX_BUFFER = 1024 * 1024;

function isLocalCompilerAllowed() {
  return process.env.NODE_ENV !== 'production' || process.env.ENABLE_LOCAL_COMPILER === 'true';
}

function isHtmlResponse(text) {
  if (!text || typeof text !== 'string') return false;
  return /<!doctype\s+html|<html[\s>]/i.test(text);
}

function formatExecutorError(status, rawText) {
  if (isHtmlResponse(rawText)) {
    return `Executor Error: ${status} (Judge0 CE unavailable)`;
  }
  const trimmed = (rawText || '').trim().slice(0, 300);
  return trimmed
    ? `Executor Error: ${status}\n${trimmed}`
    : `Executor Error: ${status} (Judge0 CE unavailable)`;
}

function execFileWithStdin(cmd, args, { timeout, stdin = '' }) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      cmd,
      args,
      { timeout, maxBuffer: LOCAL_MAX_BUFFER },
      (err, stdout, stderr) => {
        if (err) {
          err.stdout = stdout;
          err.stderr = stderr;
          reject(err);
          return;
        }
        resolve({ stdout: stdout || '', stderr: stderr || '' });
      }
    );
    if (child.stdin) {
      child.stdin.on('error', () => {});
      child.stdin.end(stdin);
    }
  });
}

async function runLocalCompiler({ code, input, language }) {
  const isC = language === 'c';
  const compiler = isC ? 'gcc' : 'g++';
  const srcName = isC ? 'main.c' : 'main.cpp';
  const compileArgs = isC
    ? ['-std=c11', '-O2', srcName, '-o', 'main']
    : ['-std=c++17', '-O2', srcName, '-o', 'main'];

  let tmpDir;
  try {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'whilecode-'));
    const srcPath = path.join(tmpDir, srcName);
    const binPath = path.join(tmpDir, 'main');
    const finalCompileArgs = compileArgs.map(a =>
      a === srcName ? srcPath : a === 'main' ? binPath : a
    );

    await writeFile(srcPath, code || '', 'utf8');

    try {
      await execFileWithStdin(compiler, finalCompileArgs, { timeout: LOCAL_COMPILE_TIMEOUT_MS });
    } catch (compileErr) {
      if (compileErr.killed) {
        return {
          status: 200,
          body: { error: 'Compilation Error:\nCompiler timed out.', executor: 'local' },
        };
      }
      const details = (compileErr.stderr || compileErr.message || 'Unknown compiler error').trim();
      return {
        status: 200,
        body: { error: `Compilation Error:\n${details}`, executor: 'local' },
      };
    }

    const start = Date.now();
    try {
      const { stdout } = await execFileWithStdin(binPath, [], {
        timeout: LOCAL_RUN_TIMEOUT_MS,
        stdin: input || '',
      });
      const elapsed = ((Date.now() - start) / 1000).toFixed(3);
      return {
        status: 200,
        body: { output: stdout || '', time: elapsed, executor: 'local' },
      };
    } catch (runErr) {
      if (runErr.killed || runErr.code === 'ETIMEDOUT') {
        return {
          status: 200,
          body: { error: 'Runtime Error:\nTime Limit Exceeded', executor: 'local' },
        };
      }
      const reason = runErr.signal
        ? `Terminated by signal ${runErr.signal}`
        : `Exit code ${runErr.code ?? 'unknown'}`;
      const details = (runErr.stderr || '').trim();
      return {
        status: 200,
        body: {
          error: details ? `Runtime Error:\n${reason}\n${details}` : `Runtime Error:\n${reason}`,
          executor: 'local',
        },
      };
    }
  } catch (err) {
    console.error('[Compile API] Local compiler failed:', err);
    return {
      status: 500,
      body: { error: `Local execution failed: ${err.message}` },
    };
  } finally {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const { code, input = '', language = 'cpp' } = body || {};
    if (typeof code !== 'string' || !code.trim()) {
      return NextResponse.json({ error: 'No code provided.' }, { status: 400 });
    }

    const mapped = LANGUAGE_MAP[language];
    const languageId = mapped ? mapped.judge0Id : 54;

    const headers = { 'Content-Type': 'application/json' };
    if (JUDGE0_API_KEY) {
      if (JUDGE0_API_HOST.includes('rapidapi')) {
        headers['X-RapidAPI-Key'] = JUDGE0_API_KEY;
        headers['X-RapidAPI-Host'] = JUDGE0_API_HOST;
      } else {
        headers['Authorization'] = `Token ${JUDGE0_API_KEY}`;
      }
    }

    const JUDGE0_URL = `https://${JUDGE0_API_HOST}/submissions?base64_encoded=true&wait=true`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), JUDGE0_TIMEOUT_MS);

    let response;
    let judge0Failure = null;
    try {
      response = await fetch(JUDGE0_URL, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          source_code: Buffer.from(code).toString('base64'),
          language_id: languageId,
          stdin: Buffer.from(input || '').toString('base64'),
        }),
      });
    } catch (fetchErr) {
      judge0Failure = fetchErr;
    } finally {
      clearTimeout(timeoutId);
    }

    if (judge0Failure) {
      const isTimeout = judge0Failure.name === 'AbortError';
      if (isLocalCompilerAllowed()) {
        console.warn(
          `[Compile API] Judge0 ${isTimeout ? 'timed out' : 'unreachable'}, falling back to local compiler.`
        );
        const localRes = await runLocalCompiler({ code, input, language });
        return NextResponse.json(localRes.body, { status: localRes.status });
      }
      return NextResponse.json(
        {
          error: isTimeout
            ? 'Executor Error: Request timed out (Judge0 CE unavailable)'
            : 'Executor Error: Unable to reach Judge0 CE',
        },
        { status: isTimeout ? 504 : 502 }
      );
    }

    if (!response.ok) {
      const rawText = await response.text().catch(() => '');
      if (response.status >= 500 && isLocalCompilerAllowed()) {
        console.warn(
          `[Compile API] Judge0 returned HTTP ${response.status}, falling back to local compiler.`
        );
        const localRes = await runLocalCompiler({ code, input, language });
        return NextResponse.json(localRes.body, { status: localRes.status });
      }
      return NextResponse.json(
        { error: formatExecutorError(response.status, rawText) },
        { status: response.status >= 500 ? 502 : response.status }
      );
    }

    const result = await response.json();

    const decodeBase64 = str => {
      if (!str) return str;
      try {
        return Buffer.from(str, 'base64').toString('utf-8');
      } catch {
        return str;
      }
    };

    if (result.status && result.status.id === 6) {
      return NextResponse.json({
        error: `Compilation Error:\n${decodeBase64(result.compile_output) || 'Unknown compiler error'}`,
      });
    }

    if (result.status && ![3, 4].includes(result.status.id)) {
      let errorMsg = `Runtime Error: ${result.status.description}`;
      if (result.stderr) errorMsg += `\n${decodeBase64(result.stderr)}`;
      if (result.message) errorMsg += `\n${decodeBase64(result.message)}`;
      return NextResponse.json({ error: errorMsg });
    }

    return NextResponse.json({
      output: decodeBase64(result.stdout) || '',
      time: result.time || 0,
    });
  } catch (err) {
    console.error('Execution API error:', err);
    return NextResponse.json({ error: `Execution failed: ${err.message}` }, { status: 500 });
  }
}
