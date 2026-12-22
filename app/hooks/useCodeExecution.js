'use client';

import { useState, useCallback } from 'react';
import { getFullCodeWithMeta } from '@/app/utils/codeTemplate';
import { formatConciseError } from '@/app/utils/errorFormatter';
import { DELIMITER } from '@/app/utils/constants';

export const useCodeExecution = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [executionTime, setExecutionTime] = useState(null);
  const [globalError, setGlobalError] = useState(null);

  const run = useCallback(
    async (tab, updateTestCase) => {
      if (isRunning || !tab) return { ok: false, skipped: true };

      setIsRunning(true);
      setGlobalError(null);
      setExecutionTime(null);

      const validCases = tab.testCases.filter(tc => tc.input?.trim());

      tab.testCases.forEach(tc => {
        const valid = tc.input?.trim();
        updateTestCase(
          tc.id,
          valid ? { status: 'running', output: '' } : { status: 'error', output: 'Empty input' },
          tab.id
        );
      });

      if (!validCases.length) {
        setIsRunning(false);
        return { ok: false, error: 'No valid test cases to run.', caseResults: [] };
      }

      const combinedInput = validCases.map(tc => tc.input).join('\n') + '\n';
      const meta = getFullCodeWithMeta(tab.code, tab.language);
      const sourceCode = meta.code;
      const lineOffset = meta.lineOffset || 0;

      try {
        const response = await fetch('/api/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: sourceCode, input: combinedInput, language: tab.language }),
        });

        let data = null;
        try {
          data = await response.json();
        } catch {
          data = null;
        }

        if (!response.ok || data?.error) {
          const rawMessage =
            (data && typeof data.error === 'string' && data.error) ||
            (response.ok
              ? 'Execution failed.'
              : `Executor Error: ${response.status} (${response.statusText || 'Request failed'})`);
          const conciseError = formatConciseError(rawMessage, lineOffset, 3);
          setGlobalError(conciseError);
          validCases.forEach(tc =>
            updateTestCase(tc.id, { status: 'error', output: conciseError }, tab.id)
          );
          return {
            ok: false,
            error: conciseError,
            caseResults: validCases.map(tc => ({
              input: tc.input,
              expectedOutput: tc.expectedOutput ?? '',
              output: conciseError,
              status: 'error',
            })),
          };
        }

        const outputs = (data?.output || '').split(DELIMITER).map(s => s.trim());
        const caseResults = validCases.map((tc, i) => {
          const actual = outputs[i] || '';
          updateTestCase(tc.id, { status: 'success', output: actual }, tab.id);
          return {
            input: tc.input,
            expectedOutput: tc.expectedOutput ?? '',
            output: actual,
            status: 'success',
          };
        });
        setExecutionTime(data?.time ?? null);
        return { ok: true, error: null, time: data?.time ?? null, caseResults };
      } catch (err) {
        const rawMsg =
          err?.message || 'Failed to execute code. Please check your connection or server.';
        const conciseError = formatConciseError(rawMsg, lineOffset, 3);
        setGlobalError(conciseError);
        validCases.forEach(tc =>
          updateTestCase(tc.id, { status: 'error', output: conciseError }, tab.id)
        );
        return { ok: false, error: conciseError, caseResults: [] };
      } finally {
        setIsRunning(false);
      }
    },
    [isRunning]
  );

  const clearError = useCallback(() => {
    setGlobalError(null);
    setExecutionTime(null);
  }, []);

  return { isRunning, executionTime, globalError, run, clearError };
};
