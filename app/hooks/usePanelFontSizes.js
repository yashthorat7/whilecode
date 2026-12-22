'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { FONT_SIZE_RANGE, STORAGE_KEYS } from '@/app/utils/constants';

const clampFontSize = value => {
  const num = Number(value);
  if (!Number.isFinite(num)) return FONT_SIZE_RANGE.default;
  return Math.min(Math.max(Math.round(num), FONT_SIZE_RANGE.min), FONT_SIZE_RANGE.max);
};

const createUniformSizes = size => {
  const clamped = clampFontSize(size);
  return {
    global: clamped,
    editor: clamped,
    io: clamped,
    notes: clamped,
    ai: clamped,
  };
};

export function usePanelFontSizes() {
  const [sizes, setSizes] = useState(() => createUniformSizes(FONT_SIZE_RANGE.default));
  const hydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.FONT_SIZES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const base = clampFontSize(parsed.global);
          setSizes({
            global: base,
            editor: clampFontSize(parsed.editor ?? base),
            io: clampFontSize(parsed.io ?? base),
            notes: clampFontSize(parsed.notes ?? base),
            ai: clampFontSize(parsed.ai ?? base),
          });
        }
      }
    } catch {} finally {
      hydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEYS.FONT_SIZES, JSON.stringify(sizes));
    } catch {}
  }, [sizes]);

  const setGlobalFontSize = useCallback(nextOrUpdater => {
    setSizes(prev => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev.global) : nextOrUpdater;
      return createUniformSizes(next);
    });
  }, []);

  const stepPanelFontSize = useCallback((panel, delta) => {
    if (!panel || !delta) return;
    setSizes(prev => {
      if (!(panel in prev) || panel === 'global') return prev;
      const next = clampFontSize(prev[panel] + delta);
      if (next === prev[panel]) return prev;
      return { ...prev, [panel]: next };
    });
  }, []);

  return {
    globalFontSize: sizes.global,
    panelFontSizes: sizes,
    setGlobalFontSize,
    stepPanelFontSize,
  };
}

export function useCtrlWheelZoom(onStep) {
  const onStepRef = useRef(onStep);
  const cleanupRef = useRef(null);

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return useCallback(el => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    if (!el) return;

    const handleWheel = e => {
      if (!e.ctrlKey && !e.metaKey) return;
      if (!e.deltaY) return;
      e.preventDefault();
      e.stopPropagation();
      onStepRef.current?.(e.deltaY < 0 ? 1 : -1);
    };

    // capture phase so monaco doesnt eat ctrl wheel
    el.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    cleanupRef.current = () => {
      el.removeEventListener('wheel', handleWheel, { capture: true });
    };
  }, []);
}
