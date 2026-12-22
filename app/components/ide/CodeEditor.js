'use client';

import Editor from '@monaco-editor/react';
import { useMemo, useCallback, useRef, useEffect } from 'react';

export default function CodeEditor({
  value,
  language = 'cpp',
  theme = 'dark',
  fontSize = 14,
  onChange,
  onRunShortcut,
  onSaveShortcut,
  editorApiRef,
}) {
  const onRunRef = useRef(onRunShortcut);
  const onSaveRef = useRef(onSaveShortcut);
  const editorInstanceRef = useRef(null);

  useEffect(() => {
    onRunRef.current = onRunShortcut;
  }, [onRunShortcut]);

  useEffect(() => {
    onSaveRef.current = onSaveShortcut;
  }, [onSaveShortcut]);

  useEffect(() => {
    return () => {
      editorInstanceRef.current = null;
      if (editorApiRef) {
        editorApiRef.current = null;
      }
    };
  }, [editorApiRef]);

  const handleMount = useCallback(
    (editor, monaco) => {
      editorInstanceRef.current = editor;

      if (editorApiRef) {
        editorApiRef.current = {
          applyEdit: nextCode => {
            const model = editor.getModel();
            if (!model || typeof nextCode !== 'string') return false;
            if (model.getValue() === nextCode) return false;
            editor.pushUndoStop();
            editor.executeEdits('ai', [
              {
                range: model.getFullModelRange(),
                text: nextCode,
                forceMoveMarkers: true,
              },
            ]);
            editor.pushUndoStop();
            return true;
          },
          runCommand: cmd => {
            const model = editor.getModel();
            if (!model) return false;
            if (cmd === 'undo') {
              editor.focus();
              editor.trigger('ai', 'undo', null);
              return true;
            }
            if (cmd === 'redo') {
              editor.focus();
              editor.trigger('ai', 'redo', null);
              return true;
            }
            if (cmd === 'format') {
              editor.getAction('editor.action.formatDocument')?.run();
              return true;
            }
            if (cmd === 'focus') {
              editor.focus();
              return true;
            }
            if (cmd === 'selectAll') {
              editor.focus();
              editor.setSelection(model.getFullModelRange());
              return true;
            }
            return false;
          },
        };
      }

      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        onRunRef.current?.();
      });
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        onSaveRef.current?.();
      });
    },
    [editorApiRef]
  );
  const handleBeforeMount = useCallback(monaco => {
    monaco.editor.defineTheme('cp-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#202023',
        'editor.foreground': '#e4e4e7',
        'editor.lineHighlightBackground': '#20202300',
        'editorLineNumber.foreground': '#71717a',
        'editorCursor.foreground': '#34d399',
        'editor.selectionBackground': '#3f3f46',
        'editor.inactiveSelectionBackground': '#3f3f4680',
        'editorWhitespace.foreground': '#3f3f46',
        'editorIndentGuide.background1': '#3f3f46',
        'editorIndentGuide.activeBackground1': '#52525b',
      },
    });
    monaco.editor.defineTheme('cp-light', {
      base: 'vs',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#ffffff',
        'editor.foreground': '#18181b',
        'editor.lineHighlightBackground': '#00000000',
        'editorLineNumber.foreground': '#a1a1aa',
        'editorCursor.foreground': '#16a34a',
        'editor.selectionBackground': '#dcfce7',
        'editor.inactiveSelectionBackground': '#e4e4e7',
        'editorWhitespace.foreground': '#e4e4e7',
        'editorIndentGuide.background1': '#e4e4e7',
        'editorIndentGuide.activeBackground1': '#d4d4d8',
      },
    });
  }, []);

  const options = useMemo(
    () => ({
      fontSize: fontSize + 1,
      fontFamily: "'Fira Code', monospace",
      fontLigatures: false,
      minimap: { enabled: false },
      automaticLayout: true,
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      lineNumbers: 'on',
      lineNumbersMinChars: 3,
      lineDecorationsWidth: 16,
      padding: { top: 12, bottom: 12 },
      roundedSelection: true,
      cursorBlinking: 'smooth',
      cursorSmoothCaretAnimation: 'on',
      cursorStyle: 'line',
      cursorWidth: 2,
      wordWrap: 'on',
      renderWhitespace: 'none',
      renderControlCharacters: false,
      renderLineHighlight: 'none',
      tabSize: 4,
      insertSpaces: true,
      autoIndent: 'full',
      folding: false,
      glyphMargin: false,
      overviewRulerBorder: false,
      scrollbar: {
        vertical: 'hidden',
        horizontal: 'hidden',
        verticalScrollbarSize: 0,
        horizontalScrollbarSize: 0,
        useShadows: false,
      },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      parameterHints: { enabled: false },
      hover: { enabled: false },
      lightbulb: { enabled: false },
      codeLens: false,
      contextmenu: false,
      matchBrackets: 'never',
      occurrencesHighlight: 'off',
      selectionHighlight: false,
      renderIndentGuides: true,
    }),
    [fontSize]
  );

  return (
    <div className="editor-wrap">
      <Editor
        height="100%"
        width="100%"
        language={language}
        value={value}
        theme={theme === 'dark' ? 'cp-dark' : 'cp-light'}
        beforeMount={handleBeforeMount}
        onMount={handleMount}
        onChange={onChange}
        options={options}
        loading={<div className="h-full w-full bg-inherit" />}
      />
    </div>
  );
}
