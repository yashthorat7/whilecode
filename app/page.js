'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Plus } from 'lucide-react';
import TabBar from './components/ide/desktop/TabBar';
import EditorPanel from './components/ide/desktop/EditorPanel';
import Toolbar from './components/ide/desktop/Toolbar';
import SidePanels from './components/ide/desktop/SidePanels';
import ShortcutsModal from './components/ide/desktop/ShortcutsModal';
import InputList from './components/ide/shared/InputList';
import OutputList from './components/ide/shared/OutputList';
import Panel from './components/ui/Panel';
import MobileEditorPanel from './components/ide/mobile/EditorPanel';
import MobileSidePanels from './components/ide/mobile/SidePanels';
import ResizeHandle from './components/ui/ResizeHandle';
import { useTabs } from './hooks/useTabs';
import { useTheme } from './hooks/useTheme';
import { useCodeExecution } from './hooks/useCodeExecution';
import { useAiAssistant } from './hooks/useAiAssistant';
import { useTimer } from './hooks/useTimer';
import { usePanelFontSizes, useCtrlWheelZoom } from './hooks/usePanelFontSizes';
import {
  FONT_SIZE_RANGE,
  isDefaultOrTrivialCode,
  stripDefaultBoilerplateComment,
} from './utils/constants';

const DEFAULT_LEFT_WIDTH = 62;
const DEFAULT_IO_HEIGHT_PCT = 28;
const IO_HEADER_PX = 28;
const RIGHT_PANE_SPAWN_PX = 246;
const RIGHT_PANE_MIN_PX = 100;
const RIGHT_PANE_COLLAPSE_PX = 60;

export default function Page() {
  const { globalFontSize, panelFontSizes, setGlobalFontSize, stepPanelFontSize } =
    usePanelFontSizes();
  const handleIoFontStep = useCallback(delta => stepPanelFontSize('io', delta), [stepPanelFontSize]);
  const handleEditorFontStep = useCallback(
    delta => stepPanelFontSize('editor', delta),
    [stepPanelFontSize]
  );
  const handleNotesFontStep = useCallback(
    delta => stepPanelFontSize('notes', delta),
    [stepPanelFontSize]
  );
  const handleAiFontStep = useCallback(delta => stepPanelFontSize('ai', delta), [stepPanelFontSize]);
  const inputContentRef = useCtrlWheelZoom(handleIoFontStep);
  const outputContentRef = useCtrlWheelZoom(handleIoFontStep);
  const fontSize = globalFontSize;
  const setFontSize = setGlobalFontSize;
  const [showRightPane, setShowRightPane] = useState(true);
  const [leftWidth, setLeftWidth] = useState(DEFAULT_LEFT_WIDTH);
  const [ioHeightPct, setIoHeightPct] = useState(DEFAULT_IO_HEIGHT_PCT);
  const [inputWidthPct, setInputWidthPct] = useState(50);
  const [ioCollapsed, setIoCollapsed] = useState(false);
  const [notesCollapsed, setNotesCollapsed] = useState(false);
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [notesMode, setNotesMode] = useState('md');
  const [topHeight, setTopHeight] = useState(70);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [mobileView, setMobileView] = useState('input');
  const [ioSplitTopPx, setIoSplitTopPx] = useState(null);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const mainRowRef = useRef(null);
  const leftPaneRef = useRef(null);
  const ioRowRef = useRef(null);
  const toolbarRef = useRef(null);
  const aiSplitTopRef = useRef(null);
  const lastLeftWidthRef = useRef(DEFAULT_LEFT_WIDTH);
  const lastIoPctRef = useRef(DEFAULT_IO_HEIGHT_PCT);
  const composerRef = useRef(null);
  const editorApiRef = useRef(null);

  const {
    tabs,
    activeTabId,
    activeTab,
    setActiveTabId,
    addTab,
    removeTab,
    reorderTabs,
    canAddTab,
    updateTabCode,
    updateTabNotes,
    updateTestCase,
    addTestCase,
    removeTestCase,
    updateActiveTab,
    resetOutputs,
    appendChatMessage,
    clearChatMessages,
    setChatSummary,
  } = useTabs();
  const { theme, toggleTheme } = useTheme();
  const { run, isRunning, globalError, clearError } = useCodeExecution();
  const { ask, loadingAction, aiError, clearAiError } = useAiAssistant();
  const timer = useTimer();

  const getLeftPctForRightPx = useCallback(minRightPx => {
    const totalWidth = mainRowRef.current?.getBoundingClientRect().width || 0;
    if (totalWidth <= 0) return 85;
    return Math.min(95, Math.max(35, ((totalWidth - minRightPx - 8) / totalWidth) * 100));
  }, []);

  const toggleRightPane = useCallback(() => {
    setShowRightPane(prev => {
      if (prev) {
        lastLeftWidthRef.current = leftWidth;
        return false;
      }
      const spawnLeft = getLeftPctForRightPx(RIGHT_PANE_SPAWN_PX);
      setLeftWidth(spawnLeft);
      lastLeftWidthRef.current = spawnLeft;
      return true;
    });
  }, [leftWidth, getLeftPctForRightPx]);

  useEffect(() => {
    const updateIoSplit = () => {
      if (!leftPaneRef.current || ioCollapsed) {
        setIoSplitTopPx(null);
        return;
      }
      const totalHeight = leftPaneRef.current.getBoundingClientRect().height;
      if (totalHeight <= 0) {
        setIoSplitTopPx(null);
        return;
      }
      const ioPx = (totalHeight * ioHeightPct) / 100;
      setIoSplitTopPx(totalHeight - ioPx - 8);
    };

    updateIoSplit();
    window.addEventListener('resize', updateIoSplit);
    return () => window.removeEventListener('resize', updateIoSplit);
  }, [ioHeightPct, ioCollapsed]);

  useEffect(() => {
    clearAiError();
  }, [activeTabId, clearAiError]);

  useEffect(() => {
    const onKeyDown = e => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (showShortcutsModal) {
          e.preventDefault();
          setShowShortcutsModal(false);
        } else if (isSaveModalOpen) {
          e.preventDefault();
          setIsSaveModalOpen(false);
        }
        return;
      }

      if (!mod) return;

      if (e.key === '/') {
        e.preventDefault();
        setShowShortcutsModal(p => !p);
      } else if (e.key === ']') {
        e.preventDefault();
        toggleRightPane();
      } else if (key === 'j' && !e.shiftKey) {
        e.preventDefault();
        setIoCollapsed(prev => {
          if (prev) {
            setIoHeightPct(lastIoPctRef.current);
            return false;
          }
          lastIoPctRef.current = ioHeightPct;
          return true;
        });
      } else if (key === 'k' && !e.shiftKey) {
        e.preventDefault();
        setShowRightPane(true);
        setChatCollapsed(false);
        setTimeout(() => composerRef.current?.focus(), 0);
      } else if (key === 's' && !e.shiftKey) {
        e.preventDefault();
        setIsSaveModalOpen(p => !p);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (activeTab && !isRunning) {
          run(activeTab, updateTestCase);
        }
      } else if (e.shiftKey && key === 'l') {
        e.preventDefault();
        toggleTheme();
      } else if (e.shiftKey && key === 'm') {
        e.preventDefault();
        setNotesMode(m => (m === 'md' ? 'raw' : 'md'));
      } else if (e.shiftKey && key === 'e') {
        e.preventDefault();
        setShowRightPane(true);
        setNotesCollapsed(p => !p);
      } else if (e.shiftKey && key === 'a') {
        e.preventDefault();
        setShowRightPane(true);
        setChatCollapsed(p => !p);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showShortcutsModal,
    isSaveModalOpen,
    toggleRightPane,
    ioHeightPct,
    activeTab,
    isRunning,
    run,
    updateTestCase,
    toggleTheme,
  ]);

  const handleResize = (_deltaX, clientX) => {
    if (!mainRowRef.current || typeof clientX !== 'number') return;
    const rect = mainRowRef.current.getBoundingClientRect();
    const totalWidth = rect.width;
    if (totalWidth <= 0) return;

    const relX = clientX - rect.left;
    const pct = (relX / totalWidth) * 100;
    const rightPx = totalWidth - relX;

    const maxLeftPct = getLeftPctForRightPx(RIGHT_PANE_MIN_PX);
    if (rightPx < RIGHT_PANE_COLLAPSE_PX) {
      lastLeftWidthRef.current = getLeftPctForRightPx(RIGHT_PANE_SPAWN_PX);
      setShowRightPane(false);
      return;
    }

    const clamped = Math.min(Math.max(pct, 35), maxLeftPct);
    setLeftWidth(clamped);
    lastLeftWidthRef.current = clamped;
  };

  const handleIoResize = (_deltaY, clientY) => {
    if (!leftPaneRef.current || typeof clientY !== 'number') return;
    const rect = leftPaneRef.current.getBoundingClientRect();
    const totalHeight = rect.height;
    if (totalHeight <= 0) return;

    const HANDLE_H = 8;
    const rawIoPx = rect.bottom - clientY - HANDLE_H / 2;
    if (rawIoPx < IO_HEADER_PX + 36) {
      if (!ioCollapsed) {
        lastIoPctRef.current = ioHeightPct;
      }
      setIoCollapsed(true);
      return;
    }

    let targetIoPx = rawIoPx;
    const targetSplitTop = totalHeight - targetIoPx - HANDLE_H;
    if (
      showRightPane &&
      typeof aiSplitTopRef.current === 'number' &&
      Math.abs(targetSplitTop - aiSplitTopRef.current) <= 14
    ) {
      targetIoPx = totalHeight - aiSplitTopRef.current - HANDLE_H;
    }

    setIoCollapsed(false);
    const nextPct = Math.min(Math.max((targetIoPx / totalHeight) * 100, 10), 90);
    setIoHeightPct(nextPct);
    lastIoPctRef.current = nextPct;
  };

  const handleInputOutputResize = (_deltaX, clientX) => {
    if (!ioRowRef.current || typeof clientX !== 'number') return;
    const rect = ioRowRef.current.getBoundingClientRect();
    const totalWidth = rect.width;
    if (totalWidth <= 0) return;

    const minPx = window.innerWidth * 0.1;
    const maxMinPct = 45;
    const minPct = Math.min((minPx / totalWidth) * 100, maxMinPct);
    const relX = clientX - rect.left;
    const pct = (relX / totalWidth) * 100;
    setInputWidthPct(Math.min(Math.max(pct, minPct), 100 - minPct));
  };

  const toggleIoCollapse = () => {
    if (ioCollapsed) {
      setIoCollapsed(false);
      setIoHeightPct(lastIoPctRef.current);
    } else {
      lastIoPctRef.current = ioHeightPct;
      setIoCollapsed(true);
    }
  };

  const handleMobileResize = deltaY => {
    const vh = window.innerHeight;
    const pct = (deltaY / vh) * 100;
    const nextPct = topHeight + pct;

    const minIoPct = (38 / vh) * 100;
    const snapPoint = 100 - minIoPct;

    if (deltaY > 0 && nextPct > snapPoint - 3) {
      setTopHeight(snapPoint);
    } else if (deltaY < 0 && nextPct < 3) {
      setTopHeight(0);
    } else {
      const minEditor = nextPct < 15 ? 0 : 30;
      setTopHeight(Math.min(Math.max(nextPct, minEditor), snapPoint));
    }
  };

  const handleMobileRun = tab => {
    run(tab, updateTestCase);

    const vh = window.innerHeight;
    const minIoPct = (32 / vh) * 100;
    const snapPoint = 100 - minIoPct;

    if (Math.abs(topHeight - snapPoint) < 1) {
      setTopHeight(50);
    }

    setMobileView('output');
  };

  const handleResetOutput = () => {
    if (isRunning) return;
    clearError();
    resetOutputs();
  };

  const applyUiActions = useCallback(
    (ui, targetTabId) => {
      if (!ui || typeof ui !== 'object') return;

      if (ui.theme === 'dark' || ui.theme === 'light' || ui.theme === 'toggle') {
        if (ui.theme === 'toggle' || ui.theme !== theme) {
          toggleTheme();
        }
      }

      if (typeof ui.fontSize === 'number' && Number.isFinite(ui.fontSize)) {
        setFontSize(
          Math.min(Math.max(Math.round(ui.fontSize), FONT_SIZE_RANGE.min), FONT_SIZE_RANGE.max)
        );
      } else if (typeof ui.fontSize === 'string' && /^[+-]\d+$/.test(ui.fontSize.trim())) {
        const delta = parseInt(ui.fontSize.trim(), 10);
        setFontSize(prev =>
          Math.min(Math.max(prev + delta, FONT_SIZE_RANGE.min), FONT_SIZE_RANGE.max)
        );
      }

      if (ui.showRightPane === 'toggle') {
        toggleRightPane();
      } else if (typeof ui.showRightPane === 'boolean') {
        setShowRightPane(ui.showRightPane);
      }

      if (ui.ioCollapsed === 'toggle') {
        setIoCollapsed(prev => {
          if (prev) setIoHeightPct(lastIoPctRef.current);
          else lastIoPctRef.current = ioHeightPct;
          return !prev;
        });
      } else if (typeof ui.ioCollapsed === 'boolean') {
        setIoCollapsed(ui.ioCollapsed);
      }

      if (ui.notesCollapsed === 'toggle') {
        setNotesCollapsed(p => !p);
      } else if (typeof ui.notesCollapsed === 'boolean') {
        setNotesCollapsed(ui.notesCollapsed);
      }

      if (ui.chatCollapsed === 'toggle') {
        setChatCollapsed(p => !p);
      } else if (typeof ui.chatCollapsed === 'boolean') {
        setChatCollapsed(ui.chatCollapsed);
      }

      if (ui.notesMode === 'toggle') {
        setNotesMode(m => (m === 'md' ? 'raw' : 'md'));
      } else if (ui.notesMode === 'md' || ui.notesMode === 'raw') {
        setNotesMode(ui.notesMode);
      }

      if (ui.timer) {
        if (ui.timer === 'start') {
          timer.setIsExpanded(true);
          timer.start();
        } else if (ui.timer === 'pause') {
          timer.pause();
        } else if (ui.timer === 'reset') {
          timer.resetAndCollapse();
        } else if (ui.timer === 'toggle') {
          timer.toggleExpand();
        } else if (ui.timer === 'expand') {
          timer.setIsExpanded(true);
        } else if (ui.timer === 'collapse') {
          timer.setIsExpanded(false);
        }
      }

      if (ui.newTab) {
        addTab();
      }
      if (typeof ui.switchTab === 'number' && ui.switchTab >= 0 && ui.switchTab < tabs.length) {
        setActiveTabId(tabs[ui.switchTab].id);
      } else if (typeof ui.switchTab === 'string' && ui.switchTab.trim()) {
        const query = ui.switchTab.trim().toLowerCase();
        const match =
          tabs.find(t => t.id === ui.switchTab.trim()) ||
          tabs.find(t => (t.name || '').toLowerCase() === query) ||
          tabs.find(t => (t.name || '').toLowerCase().includes(query));
        if (match) setActiveTabId(match.id);
      }
      if (typeof ui.openExport === 'boolean') {
        setIsSaveModalOpen(ui.openExport);
      }
      if (ui.showShortcuts === 'toggle') {
        setShowShortcutsModal(p => !p);
      } else if (typeof ui.showShortcuts === 'boolean') {
        setShowShortcutsModal(ui.showShortcuts);
      }
      if (ui.clearChat && targetTabId) {
        clearChatMessages(targetTabId);
      }
    },
    [
      addTab,
      clearChatMessages,
      ioHeightPct,
      setActiveTabId,
      setFontSize,
      tabs,
      theme,
      timer,
      toggleRightPane,
      toggleTheme,
    ]
  );

  const summarizeRunResult = runResult => {
    if (!runResult || runResult.skipped) return '';
    if (!runResult.ok) {
      return `Run error:\n\`\`\`\n${runResult.error || 'Execution failed.'}\n\`\`\``;
    }
    const lines = (runResult.caseResults || []).map((c, idx) => {
      const exp = (c.expectedOutput || '').trim();
      const got = (c.output || '').trim();
      if (!exp) return `Case ${idx + 1}: got ${got}`;
      const match = exp === got ? 'pass' : 'fail';
      return `Case ${idx + 1} (${match}): got ${got}${match === 'fail' ? `, expected ${exp}` : ''}`;
    });
    return lines.join('\n');
  };

  const handleSendAiMessage = async prompt => {
    if (!activeTab || loadingAction) return;
    const targetTab = activeTab;
    const targetTabId = targetTab.id;

    const history = (targetTab.chatMessages || [])
      .filter(m => !m.isError && m.content)
      .slice(-20)
      .map(m => ({ role: m.role, content: m.content }));

    const uiState = {
      theme,
      fontSize,
      showRightPane,
      ioCollapsed,
      notesCollapsed,
      chatCollapsed,
      notesMode,
      timerRunning: timer.isRunning,
      timerElapsed: timer.formatted,
      tabCount: tabs.length,
    };

    appendChatMessage(targetTabId, {
      id: crypto.randomUUID(),
      role: 'user',
      content: prompt,
      createdAt: Date.now(),
    });

    const result = await ask(
      prompt,
      targetTab,
      'chat',
      history,
      uiState,
      targetTab.chatSummary || ''
    );
    if (!result || result.error) {
      appendChatMessage(targetTabId, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result?.error || 'Unable to get a response from AI.',
        isError: true,
        createdAt: Date.now(),
      });
      return;
    }

    const actions = result.actions || {};
    const updates = {};
    const editorCommand = actions.editorCommand || null;
    const isRevertCmd = editorCommand === 'undo' || editorCommand === 'redo';

    if (editorCommand && targetTabId === activeTabId) {
      editorApiRef.current?.runCommand(editorCommand);
    }

    const codeAction = actions.code?.mode || result.plan?.codeAction || 'keep';
    const codeContent = actions.code?.content ?? result.code;
    if (!isRevertCmd && codeAction === 'replace' && codeContent) {
      let finalCode = codeContent;
      if (isDefaultOrTrivialCode(targetTab?.code)) {
        finalCode = stripDefaultBoilerplateComment(finalCode);
      }
      if (finalCode.trim() !== (targetTab.code || '').trim()) {
        if (targetTabId === activeTabId && editorApiRef.current?.applyEdit) {
          editorApiRef.current.applyEdit(finalCode);
        } else {
          updates.code = finalCode;
        }
      }
    }

    const notesAction = actions.notes?.mode || result.plan?.notesAction || 'keep';
    const notesContent = actions.notes?.content ?? result.notes;
    if (notesContent && (notesAction === 'append' || notesAction === 'replace')) {
      const nextNotes =
        notesAction === 'append'
          ? (targetTab.notes || '').trim()
            ? `${(targetTab.notes || '').trim()}\n\n${notesContent}`
            : notesContent
          : notesContent;
      if (nextNotes.trim() !== (targetTab.notes || '').trim()) {
        updates.notes = nextNotes;
      }
    }

    const testCasesAction = actions.testCases?.mode || result.plan?.testCasesAction || 'keep';
    const testCasesItems = actions.testCases?.items ?? result.testCases;
    if (Array.isArray(testCasesItems) && testCasesItems.length > 0) {
      const newCases = testCasesItems.map(tc => ({
        id: crypto.randomUUID(),
        input: tc.input || '',
        output: tc.output || '',
        expectedOutput: tc.output || '',
        status: 'idle',
      }));

      if (testCasesAction === 'append') {
        const existingCases = targetTab.testCases || [];
        const existingKeys = new Set(
          existingCases.map(tc => `${(tc.input || '').trim()}::${(tc.output || '').trim()}`)
        );
        const filteredNew = newCases.filter(
          nc => !existingKeys.has(`${nc.input.trim()}::${nc.output.trim()}`)
        );
        if (filteredNew.length > 0) {
          updates.testCases = [...existingCases, ...filteredNew];
        }
      } else if (testCasesAction === 'replace') {
        clearError();
        updates.testCases = newCases;
      }
    }

    const complexity = actions.complexity ?? result.complexity;
    if (complexity) {
      updates.complexity = complexity;
    }

    if (Object.keys(updates).length > 0) {
      updateActiveTab(updates, targetTabId);
    }

    if (typeof result.chatSummary === 'string' && result.chatSummary.trim()) {
      setChatSummary(targetTabId, result.chatSummary.trim());
    }

    if (actions.ui) {
      applyUiActions(actions.ui, targetTabId);
    }

    let replyText = result.reply || result.thought || 'Done.';

    if ((result.runCodeFirst || actions.runCode) && !isRunning) {
      const tabToRun = { ...targetTab, ...updates };
      const runResult = await run(tabToRun, updateTestCase);
      const runSummary = summarizeRunResult(runResult);
      if (runSummary) {
        replyText = `${replyText}\n\n${runSummary}`;
      }
    }

    if (!actions.ui?.clearChat) {
      appendChatMessage(targetTabId, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: replyText,
        createdAt: Date.now(),
      });
    }
  };

  return (
    <main className="flex h-[100svh] w-full flex-col overflow-hidden p-2 md:flex-row">
      <div className="hidden h-full w-full flex-col overflow-hidden md:flex">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div
            className="min-w-0 flex-1"
            style={{
              maxWidth: showRightPane ? `${leftWidth}%` : '100%',
              transition: isDraggingSplit
                ? 'none'
                : 'max-width 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <TabBar
              tabs={tabs}
              activeTabId={activeTabId}
              setActiveTabId={setActiveTabId}
              addTab={addTab}
              removeTab={removeTab}
              reorderTabs={reorderTabs}
              canAddTab={canAddTab}
            />
          </div>
          <div ref={toolbarRef} className="shrink-0">
            <Toolbar
              fontSize={fontSize}
              setFontSize={setFontSize}
              showRightPane={showRightPane}
              setShowRightPane={toggleRightPane}
              onDownload={() => setIsSaveModalOpen(p => !p)}
              isSaveModalOpen={isSaveModalOpen}
              theme={theme}
              toggleTheme={toggleTheme}
              timer={timer}
            />
          </div>
        </div>

        <div ref={mainRowRef} className="flex min-h-0 flex-1 flex-row overflow-hidden">
          <div
            ref={leftPaneRef}
            style={{
              flexBasis: showRightPane ? `${leftWidth}%` : '100%',
              transition: isDraggingSplit
                ? 'none'
                : 'flex-basis 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="flex h-full min-w-0 shrink-0 flex-col"
          >
            <div className="flex min-h-0 flex-1 flex-col">
              <EditorPanel
                activeTab={activeTab}
                updateTabCode={updateTabCode}
                fontSize={panelFontSizes.editor}
                onFontSizeStep={handleEditorFontStep}
                theme={theme}
                onRun={tab => run(tab, updateTestCase)}
                onSaveShortcut={() => setIsSaveModalOpen(p => !p)}
                isRunning={isRunning}
                editorApiRef={editorApiRef}
              />
            </div>

            <ResizeHandle
              orientation="horizontal"
              onResize={handleIoResize}
              onDoubleClick={() => {
                setIoCollapsed(false);
                setIoHeightPct(DEFAULT_IO_HEIGHT_PCT);
                lastIoPctRef.current = DEFAULT_IO_HEIGHT_PCT;
              }}
            />

            <div
              ref={ioRowRef}
              style={
                ioCollapsed
                  ? { height: IO_HEADER_PX, flex: `0 0 ${IO_HEADER_PX}px` }
                  : { height: `${ioHeightPct}%`, flex: `0 0 ${ioHeightPct}%` }
              }
              className="flex min-h-0 flex-row"
            >
              <div
                style={{ flexBasis: `${inputWidthPct}%` }}
                className="flex min-h-0 min-w-0 shrink-0 flex-col"
              >
                <Panel
                  className="min-h-0 flex-1"
                  header={
                    <button
                      type="button"
                      onClick={toggleIoCollapse}
                      className="uppercase outline-none"
                    >
                      INPUT
                    </button>
                  }
                  actions={
                    !ioCollapsed ? (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={addTestCase}
                        title="Add test case"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    ) : null
                  }
                >
                  {!ioCollapsed && (
                    <div ref={inputContentRef} className="flex h-full min-h-0 flex-1 flex-col">
                      <InputList
                        testCases={activeTab?.testCases || []}
                        removeTestCase={removeTestCase}
                        updateTestCase={updateTestCase}
                        fontSize={panelFontSizes.io}
                      />
                    </div>
                  )}
                </Panel>
              </div>

              <ResizeHandle
                orientation="vertical"
                onResize={handleInputOutputResize}
                onDragStart={() => setIsDraggingSplit(true)}
                onDragEnd={() => setIsDraggingSplit(false)}
                onDoubleClick={() => setInputWidthPct(50)}
              />

              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <Panel
                  className="min-h-0 flex-1"
                  header={
                    <button
                      type="button"
                      onClick={handleResetOutput}
                      className="uppercase outline-none"
                      title="Reset"
                    >
                      OUTPUT
                    </button>
                  }
                  actions={<span className="header-badge">{activeTab?.complexity || '-- --'}</span>}
                >
                  {!ioCollapsed && (
                    <div ref={outputContentRef} className="flex h-full min-h-0 flex-1 flex-col">
                      <OutputList
                        testCases={activeTab?.testCases || []}
                        globalError={globalError}
                        fontSize={panelFontSizes.io}
                      />
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          </div>

          <ResizeHandle
            orientation="vertical"
            onResize={handleResize}
            onDragStart={() => setIsDraggingSplit(true)}
            onDragEnd={() => setIsDraggingSplit(false)}
            onDoubleClick={() => {
              setLeftWidth(DEFAULT_LEFT_WIDTH);
              lastLeftWidthRef.current = DEFAULT_LEFT_WIDTH;
            }}
            className={showRightPane ? '' : 'pointer-events-none !w-0 opacity-0'}
          />

          <div
            style={{
              transform: showRightPane ? 'translateX(0)' : 'translateX(16px)',
              minWidth: showRightPane ? RIGHT_PANE_MIN_PX : 0,
              transition: isDraggingSplit
                ? 'none'
                : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={`flex flex-1 flex-col overflow-hidden ${
              showRightPane ? '' : 'pointer-events-none invisible basis-0'
            }`}
          >
            <SidePanels
              isSaveModalOpen={isSaveModalOpen}
              setIsSaveModalOpen={setIsSaveModalOpen}
              tabs={tabs}
              activeTabId={activeTabId}
              activeTab={activeTab}
              updateTabNotes={updateTabNotes}
              chatMessages={activeTab?.chatMessages || []}
              onSendAiMessage={handleSendAiMessage}
              onClearAiChat={() => activeTabId && clearChatMessages(activeTabId)}
              loadingAction={loadingAction}
              aiError={aiError}
              notesFontSize={panelFontSizes.notes}
              aiFontSize={panelFontSizes.ai}
              onNotesFontSizeStep={handleNotesFontStep}
              onAiFontSizeStep={handleAiFontStep}
              notesCollapsed={notesCollapsed}
              setNotesCollapsed={setNotesCollapsed}
              chatCollapsed={chatCollapsed}
              setChatCollapsed={setChatCollapsed}
              notesMode={notesMode}
              onToggleNotesMode={() => setNotesMode(m => (m === 'md' ? 'raw' : 'md'))}
              composerRef={composerRef}
              ioSplitTopPx={ioSplitTopPx}
              aiSplitTopRef={aiSplitTopRef}
            />
          </div>
        </div>
      </div>

      <div className="flex h-full w-full flex-col md:hidden">
        <div style={{ flexBasis: `${topHeight}%` }} className="min-h-0">
          <MobileEditorPanel
            activeTab={activeTab}
            updateTabCode={updateTabCode}
            fontSize={fontSize}
            theme={theme}
            onRun={handleMobileRun}
            isRunning={isRunning}
          />
        </div>

        <ResizeHandle orientation="horizontal" onResize={handleMobileResize} isMobileResize />

        <div className="min-h-0 flex-1">
          <MobileSidePanels
            testCases={activeTab?.testCases || []}
            addTestCase={addTestCase}
            removeTestCase={removeTestCase}
            updateTestCase={updateTestCase}
            globalError={globalError}
            activeTab={activeTab}
            complexity={activeTab?.complexity}
            fontSize={fontSize}
            onRun={handleMobileRun}
            isRunning={isRunning}
            activeView={mobileView}
            setActiveView={setMobileView}
            onResetOutput={handleResetOutput}
          />
        </div>
      </div>

      {showShortcutsModal && <ShortcutsModal onClose={() => setShowShortcutsModal(false)} />}
    </main>
  );
}
