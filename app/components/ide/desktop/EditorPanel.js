import Panel from '../../ui/Panel';
import CodeEditor from '../CodeEditor';
import { useCtrlWheelZoom } from '@/app/hooks/usePanelFontSizes';

export default function EditorPanel({
  activeTab,
  updateTabCode,
  fontSize,
  onFontSizeStep,
  theme,
  onRun,
  onSaveShortcut,
  isRunning,
  editorApiRef,
}) {
  const contentRef = useCtrlWheelZoom(onFontSizeStep);

  if (!activeTab) return <Panel className="relative z-10 -mt-px flex-1 rounded-tl-none" />;

  return (
    <Panel className="relative z-10 flex-1 overflow-hidden rounded-tl-none p-0">
      <div ref={contentRef} className="h-full w-full min-h-0">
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
