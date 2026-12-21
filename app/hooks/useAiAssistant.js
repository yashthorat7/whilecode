'use client';

import { useState, useCallback, useRef } from 'react';

export const useAiAssistant = () => {
  const [loadingAction, setLoadingAction] = useState(null);
  const [aiError, setAiError] = useState(null);
  const inFlightRef = useRef(false);

  const clearAiError = useCallback(() => {
    setAiError(null);
  }, []);

  const ask = useCallback(async (prompt, tab, action = 'search', history = []) => {
    if (inFlightRef.current) return null;
    inFlightRef.current = true;
    setLoadingAction(action);
    setAiError(null);

    try {
      const payload = {
        prompt,
        action,
        context: {
          code: tab?.code || '',
          notes: tab?.notes || '',
          language: tab?.language || 'cpp',
          testCases: (tab?.testCases || []).map(tc => ({
            input: tc.input,
            output: tc.output,
            expectedOutput: tc.expectedOutput,
            status: tc.status,
          })),
        },
      };

      if (Array.isArray(history) && history.length > 0) {
        payload.history = history.slice(-10);
      }

      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        const message =
          (data && typeof data.error === 'string' && data.error) ||
          `AI request failed (${response.status}).`;
        setAiError(message);
        return null;
      }

      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        setAiError('AI returned an invalid response.');
        return null;
      }

      return data;
    } catch (err) {
      setAiError(err?.message || 'Unable to reach AI service.');
      return null;
    } finally {
      inFlightRef.current = false;
      setLoadingAction(null);
    }
  }, []);

  return { loadingAction, aiError, clearAiError, ask };
};
