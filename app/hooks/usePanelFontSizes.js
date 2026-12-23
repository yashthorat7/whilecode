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

const FONT_PANELS = new Set(['editor', 'io', 'notes', 'ai']);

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
    } catch {
    } finally {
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

  useEffect(() => {
    const handleWheel = e => {
      if (!e.ctrlKey && !e.metaKey) return;
      const panel =
        e.target instanceof Element
          ? e.target.closest('[data-font-panel]')?.getAttribute('data-font-panel')
          : null;
      if (!panel || !FONT_PANELS.has(panel)) return;
      if (!e.deltaY) return;
      e.preventDefault();
      e.stopPropagation();
      stepPanelFontSize(panel, e.deltaY < 0 ? 1 : -1);
    };

    // capture phase so monaco doesnt eat ctrl wheel
    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    return () => {
      window.removeEventListener('wheel', handleWheel, { capture: true });
    };
  }, [stepPanelFontSize]);

  return {
    globalFontSize: sizes.global,
    panelFontSizes: sizes,
    setGlobalFontSize,
    stepPanelFontSize,
  };
}
