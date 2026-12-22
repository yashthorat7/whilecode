'use client';

import { useState } from 'react';
import Panel from '../../ui/Panel';
import LiveMarkdownEditor from '../shared/LiveMarkdownEditor';
import { useCtrlWheelZoom } from '@/app/hooks/usePanelFontSizes';

export default function NotesPanel({
  tabId,
  notes,
  updateNotes,
  fontSize = 14,
  onFontSizeStep,
  isCollapsed,
  onToggleCollapse,
  mode: controlledMode,
  onToggleMode,
}) {
  const [internalMode, setInternalMode] = useState('md');
  const contentRef = useCtrlWheelZoom(onFontSizeStep);
  const mode = controlledMode ?? internalMode;
  const handleToggleMode = onToggleMode ?? (() => setInternalMode(m => (m === 'md' ? 'raw' : 'md')));

  return (
    <Panel
      className="flex-1"
      header={
        <button type="button" onClick={onToggleCollapse} className="uppercase outline-none">
          NOTES
        </button>
      }
      actions={
        !isCollapsed ? (
          <button
            type="button"
            onClick={handleToggleMode}
            className="text-[10px] uppercase text-zinc-500 transition-colors hover:text-zinc-200"
            title={mode === 'md' ? 'Switch to raw Markdown' : 'Switch to live Markdown'}
          >
            {mode === 'md' ? 'Raw' : 'MD'}
          </button>
        ) : null
      }
    >
      {!isCollapsed && (
        <div ref={contentRef} className="flex h-full min-h-0 flex-1 flex-col">
          <LiveMarkdownEditor
            key={tabId || 'notes'}
            value={notes || ''}
            onChange={updateNotes}
            fontSize={fontSize}
            mode={mode}
          />
        </div>
      )}
    </Panel>
  );
}
