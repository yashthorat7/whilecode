'use client';

import { useState, useCallback, useRef } from 'react';

export const useAiAssistant = () => {
  const [loadingAction, setLoadingAction] = useState(null);
  const [aiError, setAiError] = useState(null);
  const inFlightRef = useRef(false);

  const clearAiError = useCallback(() => {
    setAiError(null);
  }, []);

  const ask = useCallback(
    async (prompt, tab, action = 'chat', history = [], uiState = null, chatSummary = '') => {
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
            ...(uiState ? { uiState } : {}),
          },
        };

        if (Array.isArray(history) && history.length > 0) {
          payload.history = history.slice(-20);
        }

        if (typeof chatSummary === 'string' && chatSummary.trim()) {
          payload.chatSummary = chatSummary.trim();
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
          return { error: message };
        }

        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          const message = 'AI returned an invalid response.';
          setAiError(message);
          return { error: message };
        }

        return data;
      } catch (err) {
        const message = err?.message || 'Unable to reach AI service.';
        setAiError(message);
        return { error: message };
      } finally {
        inFlightRef.current = false;
        setLoadingAction(null);
      }
    },
    []
  );

  return { loadingAction, aiError, clearAiError, ask };
};
