'use client';
import { useState, useRef, useEffect } from 'react';
import TabBar from './components/ide/desktop/TabBar';
import EditorPanel from './components/ide/desktop/EditorPanel';
import Toolbar from './components/ide/desktop/Toolbar';
import SidePanels from './components/ide/desktop/SidePanels';
import MobileEditorPanel from './components/ide/mobile/EditorPanel';
import MobileSidePanels from './components/ide/mobile/SidePanels';
import ResizeHandle from './components/ui/ResizeHandle';
import { useTabs } from './hooks/useTabs';
import { useTheme } from './hooks/useTheme';
import { useCodeExecution } from './hooks/useCodeExecution';
import { useAiAssistant } from './hooks/useAiAssistant';
import { isDefaultOrTrivialCode, stripDefaultBoilerplateComment } from './utils/constants';

export default function Page() {
  const [fontSize, setFontSize] = useState(14);
  const [showNotes, setShowNotes] = useState(false);
  const [leftWidth, setLeftWidth] = useState(75);
  const [topHeight, setTopHeight] = useState(70);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [mobileView, setMobileView] = useState('input');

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
  } = useTabs();
  const { theme, toggleTheme } = useTheme();
  const { run, isRunning, globalError, clearError } = useCodeExecution();
  const { ask, loadingAction, aiError, clearAiError } = useAiAssistant();
  const aiHistoryRef = useRef({});

  useEffect(() => {
    clearAiError();
  }, [activeTabId, clearAiError]);

  const handleResize = deltaX => {
    const pct = (deltaX / window.innerWidth) * 100;
    setLeftWidth(prev => Math.min(Math.max(prev + pct, 50), 85));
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

  const handleAiAction = async action => {
    if (!activeTab || loadingAction) return;
    const targetTab = activeTab;
    const targetTabId = targetTab.id;
    const prompts = {
      search: targetTab.notes || 'Find a coding problem.',
      solution: 'Write a complete solution based on the notes and test cases.',
      inspect: 'Inspect the code and test results. Determine complexity and any bugs.',
      hint: 'Give me soft hints only, do not reveal the answer.',
    };
    const prompt = prompts[action];
    const tabHistory = aiHistoryRef.current[targetTabId] || [];
    const result = await ask(prompt, targetTab, action, tabHistory);
    if (!result) return;

    const assistantSummary = result.thought || result.notes || result.complexity || '';
    if (assistantSummary) {
      aiHistoryRef.current[targetTabId] = [
        ...tabHistory,
        { role: 'user', content: `[${action}] ${prompt}` },
        { role: 'assistant', content: assistantSummary },
      ].slice(-10);
    }

    const updates = {};

    const codeAction = result.plan?.codeAction || (result.code ? 'replace' : 'keep');
    if (codeAction === 'replace' && result.code) {
      let finalCode = result.code;
      if (isDefaultOrTrivialCode(targetTab?.code)) {
        finalCode = stripDefaultBoilerplateComment(finalCode);
      }
      updates.code = finalCode;
    }

    const notesAction =
      result.plan?.notesAction ||
      (action === 'inspect' ? 'append' : result.notes ? 'replace' : 'keep');

    if (result.notes) {
      if (notesAction === 'append') {
        const existing = (targetTab.notes || '').trim();
        updates.notes = existing ? `${existing}\n\n${result.notes}` : result.notes;
      } else if (notesAction === 'replace') {
        updates.notes = result.notes;
      }
    }

    const testCasesAction =
      result.plan?.testCasesAction || (action === 'search' ? 'replace' : 'keep');

    if (result.testCases && Array.isArray(result.testCases) && result.testCases.length > 0) {
      const newCases = result.testCases.map(tc => ({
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
        updates.testCases = [...existingCases, ...filteredNew];
      } else if (testCasesAction === 'replace') {
        clearError();
        updates.testCases = newCases;
      }
    }

    if (result.complexity) {
      updates.complexity = result.complexity;
    }

    if (Object.keys(updates).length > 0) {
      updateActiveTab(updates, targetTabId);
    }
  };

  return (
    <main className="flex h-[100svh] w-full flex-col overflow-hidden p-2 md:flex-row">
      <div className="hidden h-full w-full flex-row overflow-hidden md:flex">
        <div style={{ flexBasis: `${leftWidth}%` }} className="flex h-full min-w-0 flex-col">
          <TabBar
            tabs={tabs}
            activeTabId={activeTabId}
            setActiveTabId={setActiveTabId}
            addTab={addTab}
            removeTab={removeTab}
            reorderTabs={reorderTabs}
            canAddTab={canAddTab}
          />
          <EditorPanel
            activeTab={activeTab}
            updateTabCode={updateTabCode}
            fontSize={fontSize}
            theme={theme}
            onRun={tab => run(tab, updateTestCase)}
            isRunning={isRunning}
          />
        </div>

        <ResizeHandle orientation="vertical" onResize={handleResize} />

        <div className="flex min-w-[155px] flex-1 flex-col">
          <Toolbar
            fontSize={fontSize}
            setFontSize={setFontSize}
            showNotes={showNotes}
            setShowNotes={setShowNotes}
            onDownload={() => setIsSaveModalOpen(p => !p)}
            isSaveModalOpen={isSaveModalOpen}
            theme={theme}
            toggleTheme={toggleTheme}
          />
          <SidePanels
            showNotes={showNotes}
            isSaveModalOpen={isSaveModalOpen}
            setIsSaveModalOpen={setIsSaveModalOpen}
            tabs={tabs}
            activeTabId={activeTabId}
            activeTab={activeTab}
            updateTabNotes={updateTabNotes}
            updateTestCase={updateTestCase}
            addTestCase={addTestCase}
            removeTestCase={removeTestCase}
            globalError={globalError}
            onAiAction={handleAiAction}
            loadingAction={loadingAction}
            aiError={aiError}
            onClearAiError={clearAiError}
            complexity={activeTab?.complexity}
            fontSize={fontSize}
            onResetOutput={handleResetOutput}
          />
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
    </main>
  );
}
