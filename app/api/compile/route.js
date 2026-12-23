import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const GODBOLT_TIMEOUT_MS = 12000;
const WANDBOX_TIMEOUT_MS = 22000;
const LOCAL_COMPILE_TIMEOUT_MS = 10000;
const LOCAL_RUN_TIMEOUT_MS = 5000;
const LOCAL_MAX_BUFFER = 1024 * 1024;

function isLocalCompilerAllowed() {
  return process.env.NODE_ENV !== 'production' || process.env.ENABLE_LOCAL_COMPILER === 'true';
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
          ok: true,
          status: 200,
          body: { error: 'Compilation Error:\nCompiler timed out.', executor: 'local' },
        };
      }
      const details = (compileErr.stderr || compileErr.message || 'Unknown compiler error').trim();
      return {
        ok: true,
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
        ok: true,
        status: 200,
        body: { output: stdout || '', time: elapsed, executor: 'local' },
      };
    } catch (runErr) {
      if (runErr.killed || runErr.code === 'ETIMEDOUT') {
        return {
          ok: true,
          status: 200,
          body: { error: 'Runtime Error:\nTime Limit Exceeded', executor: 'local' },
        };
      }
      const reason = runErr.signal
        ? `Terminated by signal ${runErr.signal}`
        : `Exit code ${runErr.code ?? 'unknown'}`;
      const details = (runErr.stderr || '').trim();
      return {
        ok: true,
        status: 200,
        body: {
          error: details ? `Runtime Error:\n${reason}\n${details}` : `Runtime Error:\n${reason}`,
          executor: 'local',
        },
      };
    }
  } catch (err) {
    console.error('[Compile API] Local compiler failed:', err);
    return { ok: false, status: 500, error: `Local execution failed: ${err.message}` };
  } finally {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

function formatGodboltStreams(streams) {
  if (!Array.isArray(streams)) return '';
  return streams.map(item => (item && typeof item.text === 'string' ? item.text : '')).join('\n');
}

async function runGodbolt({ code, input, language }) {
  const isC = language === 'c';
  const compilerId = isC ? 'cg142' : 'g142';
  const userArguments = isC ? '-std=c11 -O2' : '-std=c++17 -O2';
  const url = `https://godbolt.org/api/compiler/${compilerId}/compile`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GODBOLT_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        source: code || '',
        options: {
          userArguments,
          executeParameters: {
            args: '',
            stdin: input || '',
          },
          compilerOptions: {
            executorRequest: true,
          },
        },
      }),
    });

    if (!res.ok) {
      return { ok: false, status: res.status, error: `Godbolt HTTP ${res.status}` };
    }

    const data = await res.json();
    const build = data.buildResult;

    if (build && build.code !== 0) {
      const details = (
        formatGodboltStreams(build.stderr) ||
        formatGodboltStreams(build.stdout) ||
        'Unknown compiler error'
      ).trim();
      return {
        ok: true,
        status: 200,
        body: { error: `Compilation Error:\n${details}`, executor: 'godbolt' },
      };
    }

    if (data.timedOut) {
      return {
        ok: true,
        status: 200,
        body: { error: 'Runtime Error:\nTime Limit Exceeded', executor: 'godbolt' },
      };
    }

    if (data.code !== 0) {
      const stderr = formatGodboltStreams(data.stderr).trim();
      const reason = `Exit code ${data.code ?? 'unknown'}`;
      return {
        ok: true,
        status: 200,
        body: {
          error: stderr ? `Runtime Error:\n${reason}\n${stderr}` : `Runtime Error:\n${reason}`,
          executor: 'godbolt',
        },
      };
    }

    const stdout = formatGodboltStreams(data.stdout);
    const time = typeof data.execTime === 'number' ? (data.execTime / 1000).toFixed(3) : '0.000';
    return {
      ok: true,
      status: 200,
      body: { output: stdout, time, executor: 'godbolt' },
    };
  } catch (err) {
    return {
      ok: false,
      status: err.name === 'AbortError' ? 504 : 502,
      error: err.name === 'AbortError' ? 'Godbolt timed out' : err.message,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function runWandbox({ code, input, language }) {
  const isC = language === 'c';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), WANDBOX_TIMEOUT_MS);
  const start = Date.now();

  try {
    const res = await fetch('https://wandbox.org/api/compile.json', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        compiler: isC ? 'gcc-head-c' : 'gcc-head',
        code: code || '',
        options: isC ? 'c11,O2' : 'c++17,O2',
        stdin: input || '',
      }),
    });

    if (!res.ok) {
      return { ok: false, status: res.status, error: `Wandbox HTTP ${res.status}` };
    }

    const data = await res.json();
    const compileErr = (data.compiler_error || '').trim();
    const exitStatus = data.status;

    if (compileErr && !data.program_output && exitStatus !== '0') {
      return {
        ok: true,
        status: 200,
        body: { error: `Compilation Error:\n${compileErr}`, executor: 'wandbox' },
      };
    }

    if (data.signal || (exitStatus !== undefined && exitStatus !== '0' && exitStatus !== 0)) {
      const reason = data.signal
        ? `Terminated by signal ${data.signal}`
        : `Exit code ${exitStatus ?? 'unknown'}`;
      const details = (data.program_error || compileErr || '').trim();
      return {
        ok: true,
        status: 200,
        body: {
          error: details ? `Runtime Error:\n${reason}\n${details}` : `Runtime Error:\n${reason}`,
          executor: 'wandbox',
        },
      };
    }

    const elapsed = ((Date.now() - start) / 1000).toFixed(3);
    return {
      ok: true,
      status: 200,
      body: { output: data.program_output || '', time: elapsed, executor: 'wandbox' },
    };
  } catch (err) {
    return {
      ok: false,
      status: err.name === 'AbortError' ? 504 : 502,
      error: err.name === 'AbortError' ? 'Wandbox timed out' : err.message,
    };
  } finally {
    clearTimeout(timeoutId);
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

    const godboltRes = await runGodbolt({ code, input, language });
    if (godboltRes.ok) {
      return NextResponse.json(godboltRes.body, { status: godboltRes.status });
    }

    console.warn(`[Compile API] Godbolt failed (${godboltRes.error}), falling back to Wandbox.`);
    const wandboxRes = await runWandbox({ code, input, language });
    if (wandboxRes.ok) {
      return NextResponse.json(wandboxRes.body, { status: wandboxRes.status });
    }

    if (isLocalCompilerAllowed()) {
      console.warn(
        `[Compile API] Wandbox failed (${wandboxRes.error}), falling back to local compiler.`
      );
      const localRes = await runLocalCompiler({ code, input, language });
      if (localRes.ok) {
        return NextResponse.json(localRes.body, { status: localRes.status });
      }
    }

    return NextResponse.json(
      {
        error: `Executor Error: All remote executors unavailable (${godboltRes.error}; ${wandboxRes.error})`,
      },
      { status: godboltRes.status === 504 && wandboxRes.status === 504 ? 504 : 502 }
    );
  } catch (err) {
    console.error('Execution API error:', err);
    return NextResponse.json({ error: `Execution failed: ${err.message}` }, { status: 500 });
  }
}
