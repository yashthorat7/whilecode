'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import Panel from '../../ui/Panel';
import { SHORTCUTS } from '@/app/utils/shortcuts';

export default function ShortcutsModal({ onClose }) {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsMac(/mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || ''));
    }
  }, []);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }}
      onClick={onClose}
    >
      <div className="w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <Panel
          className="w-full shadow-xl"
          header="SHORTCUTS"
          actions={
            <button
              type="button"
              onClick={onClose}
              className="icon-btn"
              title="Close (Esc)"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          }
        >
          <div className="panel-list max-h-[65vh]">
            {SHORTCUTS.map(shortcut => (
              <div
                key={shortcut.id}
                className="flex items-center justify-between gap-4 px-3 py-2 text-xs"
              >
                <span style={{ color: 'var(--text-chat-body)' }}>{shortcut.description}</span>
                <kbd
                  className="shrink-0 font-mono text-[11px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {isMac ? shortcut.macKeys : shortcut.keys}
                </kbd>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
