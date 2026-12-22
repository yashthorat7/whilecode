import Panel from '../../ui/Panel';
import CodeEditor from '../CodeEditor';

export default function EditorPanel({
  activeTab,
  updateTabCode,
  fontSize,
  theme,
  onRun,
  onSaveShortcut,
  isRunning,
  editorApiRef,
}) {
  if (!activeTab) {
    return (
      <Panel
        data-font-panel="editor"
        className="relative z-10 -mt-px flex-1 rounded-tl-none"
      />
    );
  }

  return (
    <Panel
      data-font-panel="editor"
      className="relative z-10 flex-1 overflow-hidden rounded-tl-none p-0"
    >
      <div className="h-full w-full min-h-0">
        <CodeEditor
          value={activeTab.code}
          language={activeTab.language}
          theme={theme}
          fontSize={fontSize}
          onChange={updateTabCode}
          onRunShortcut={() => onRun(activeTab)}
          onSaveShortcut={onSaveShortcut}
          editorApiRef={editorApiRef}
        />
      </div>
      <div className="absolute top-2 right-2 z-20">
        <button className="run-btn" onClick={() => onRun(activeTab)} disabled={isRunning}>
          {isRunning ? 'Running...' : 'Run'}
        </button>
      </div>
    </Panel>
  );
}
