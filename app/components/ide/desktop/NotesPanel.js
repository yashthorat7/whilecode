import Panel from '../../ui/Panel';
import AiDrawer from '../../ui/AiDrawer';

export default function NotesPanel({
  notes,
  updateNotes,
  onAiAction,
  loadingAction,
  aiError,
  onClearAiError,
  fontSize = 14,
}) {
  return (
    <Panel className="flex-1">
      <div className="group relative flex h-full w-full flex-col">
        <textarea
          style={{ fontSize }}
          className="notes-textarea"
          placeholder="Notes..."
          value={notes || ''}
          onChange={e => updateNotes(e.target.value)}
          spellCheck={false}
        />
        {aiError && (
          <button
            type="button"
            onClick={onClearAiError}
            title="Dismiss AI error"
            className="mx-2 mb-2 rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-left text-[11px] break-words"
            style={{ color: 'var(--c-error)' }}
          >
            AI error: {aiError}
          </button>
        )}
        <AiDrawer
          className={`absolute right-2 bottom-2 z-10 transition-opacity duration-300 ${
            loadingAction ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
          onAiAction={onAiAction}
          loadingAction={loadingAction}
        />
      </div>
    </Panel>
  );
}
