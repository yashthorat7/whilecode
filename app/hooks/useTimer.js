'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

export function formatElapsed(totalSeconds) {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  const pad = n => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(rem)}`;
  return `${pad(mins)}:${pad(rem)}`;
}

export function useTimer() {
  const [elapsed, setElapsed] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const startedAtRef = useRef(null);
  const accumulatedMsRef = useRef(0);

  const syncElapsed = useCallback(() => {
    const runningMs = startedAtRef.current !== null ? Date.now() - startedAtRef.current : 0;
    const totalSeconds = Math.floor((accumulatedMsRef.current + runningMs) / 1000);
    setElapsed(prev => (prev === totalSeconds ? prev : totalSeconds));
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    syncElapsed();
    const id = setInterval(syncElapsed, 250);
    return () => clearInterval(id);
  }, [isRunning, syncElapsed]);

  const start = useCallback(() => {
    if (startedAtRef.current !== null) return;
    startedAtRef.current = Date.now();
    setIsRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (startedAtRef.current !== null) {
      accumulatedMsRef.current += Date.now() - startedAtRef.current;
      startedAtRef.current = null;
    }
    setIsRunning(false);
    syncElapsed();
  }, [syncElapsed]);

  const toggleRunning = useCallback(() => {
    if (startedAtRef.current !== null) {
      pause();
    } else {
      start();
    }
  }, [pause, start]);

  const reset = useCallback(() => {
    startedAtRef.current = null;
    accumulatedMsRef.current = 0;
    setIsRunning(false);
    setElapsed(0);
  }, []);

  const resetAndCollapse = useCallback(() => {
    startedAtRef.current = null;
    accumulatedMsRef.current = 0;
    setIsRunning(false);
    setElapsed(0);
    setIsExpanded(false);
  }, []);

  const toggleExpand = useCallback(() => {
    setIsExpanded(prev => {
      const next = !prev;
      if (next && accumulatedMsRef.current === 0 && startedAtRef.current === null) {
        startedAtRef.current = Date.now();
        setIsRunning(true);
      }
      return next;
    });
  }, []);

  return {
    elapsed,
    formatted: formatElapsed(elapsed),
    isRunning,
    isExpanded,
    start,
    pause,
    toggleRunning,
    reset,
    resetAndCollapse,
    setIsExpanded,
    toggleExpand,
  };
}
