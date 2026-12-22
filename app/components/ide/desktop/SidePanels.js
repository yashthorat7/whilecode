import { useState, useRef, useEffect } from 'react';
import NotesPanel from './NotesPanel';
import AiChatPanel from './AiChatPanel';
import ResizeHandle from '../../ui/ResizeHandle';
import SaveModal from './SaveModal';

const DEFAULT_NOTES_PCT = 55;
const HEADER_HEIGHT_PX = 28;
const HANDLE_HEIGHT_PX = 8;
const SNAP_THRESHOLD_PX = 48;
const CROSSHAIR_SNAP_PX = 14;

export default function SidePanels({
  isSaveModalOpen,
  setIsSaveModalOpen,
  tabs,
  activeTabId,
  activeTab,
  updateTabNotes,
  chatMessages,
  onSendAiMessage,
  onClearAiChat,
  loadingAction,
  aiError,
  fontSize,
  notesCollapsed,
  setNotesCollapsed,
  chatCollapsed,
  setChatCollapsed,
  notesMode,
  onToggleNotesMode,
  composerRef,
  ioSplitTopPx,
  aiSplitTopRef,
}) {
  const [notesPct, setNotesPct] = useState(DEFAULT_NOTES_PCT);
  const lastNotesPctRef = useRef(DEFAULT_NOTES_PCT);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!aiSplitTopRef) return;
    const updateAiSplit = () => {
      if (!containerRef.current || notesCollapsed || chatCollapsed) {
        aiSplitTopRef.current = null;
        return;
      }
      const totalHeight = containerRef.current.getBoundingClientRect().height;
      const availH = totalHeight - HANDLE_HEIGHT_PX;
      if (availH <= 0) {
        aiSplitTopRef.current = null;
        return;
      }
      aiSplitTopRef.current = (availH * notesPct) / 100;
    };

    updateAiSplit();
    window.addEventListener('resize', updateAiSplit);
    return () => window.removeEventListener('resize', updateAiSplit);
  }, [notesPct, notesCollapsed, chatCollapsed, aiSplitTopRef]);

  const handleResize = (_deltaY, clientY) => {
    if (!containerRef.current || typeof clientY !== 'number') return;
    const rect = containerRef.current.getBoundingClientRect();
    const totalHeight = rect.height;
    const availH = totalHeight - HANDLE_HEIGHT_PX;
    if (availH <= 0) return;

    const relY = clientY - rect.top;

    // Top snap: collapse NOTES to header-only 28px
    if (relY < HEADER_HEIGHT_PX + SNAP_THRESHOLD_PX) {
      if (!notesCollapsed) {
        lastNotesPctRef.current = notesPct;
      }
      setNotesCollapsed(true);
      setChatCollapsed(false);
      return;
    }

    // Bottom snap: collapse AI to header-only 28px
    if (totalHeight - relY < HEADER_HEIGHT_PX + SNAP_THRESHOLD_PX) {
      if (!chatCollapsed) {
        lastNotesPctRef.current = notesPct;
      }
      setChatCollapsed(true);
      setNotesCollapsed(false);
      return;
    }

    // Align top edge of right ResizeHandle (availH * notesPct / 100) with left ioSplitTopPx
    let targetNotesPx = relY - HANDLE_HEIGHT_PX / 2;
    if (
      typeof ioSplitTopPx === 'number' &&
      Math.abs(targetNotesPx - ioSplitTopPx) <= CROSSHAIR_SNAP_PX
    ) {
      targetNotesPx = ioSplitTopPx;
    }

    setNotesCollapsed(false);
    setChatCollapsed(false);
    const nextPct = Math.min(Math.max((targetNotesPx / availH) * 100, 5), 95);
    setNotesPct(nextPct);
    lastNotesPctRef.current = nextPct;
  };

  const resetSplit = () => {
    setNotesCollapsed(false);
    setChatCollapsed(false);
    setNotesPct(DEFAULT_NOTES_PCT);
    lastNotesPctRef.current = DEFAULT_NOTES_PCT;
  };

  const toggleNotes = () => {
    if (notesCollapsed) {
      setNotesCollapsed(false);
      setNotesPct(lastNotesPctRef.current);
    } else {
      lastNotesPctRef.current = notesPct;
      setNotesCollapsed(true);
    }
  };

  const toggleChat = () => {
    if (chatCollapsed) {
      setChatCollapsed(false);
      setNotesPct(lastNotesPctRef.current);
    } else {
      lastNotesPctRef.current = notesPct;
      setChatCollapsed(true);
    }
  };

  const notesStyle = notesCollapsed
    ? { height: HEADER_HEIGHT_PX, flex: `0 0 ${HEADER_HEIGHT_PX}px` }
    : chatCollapsed
      ? { flex: '1 1 0px' }
      : { flex: `${notesPct} ${notesPct} 0px` };

  const chatStyle = chatCollapsed
    ? { height: HEADER_HEIGHT_PX, flex: `0 0 ${HEADER_HEIGHT_PX}px` }
    : notesCollapsed
      ? { flex: '1 1 0px' }
      : { flex: `${100 - notesPct} ${100 - notesPct} 0px` };

  return (
    <div className="relative flex-1 overflow-hidden">
      {isSaveModalOpen && (
        <div className="modal-overlay">
          <div className="flex w-full flex-col" style={{ height: '40%' }}>
            <SaveModal
              tabs={tabs}
              activeTabId={activeTabId}
              onClose={() => setIsSaveModalOpen(false)}
            />
          </div>
        </div>
      )}

      <div ref={containerRef} className="hidden h-full md:flex md:flex-col">
        <div style={notesStyle} className="flex min-h-0 flex-col">
          <NotesPanel
            tabId={activeTabId}
            notes={activeTab?.notes}
            updateNotes={updateTabNotes}
            fontSize={fontSize}
            isCollapsed={notesCollapsed}
            onToggleCollapse={toggleNotes}
            mode={notesMode}
            onToggleMode={onToggleNotesMode}
          />
        </div>

        <ResizeHandle
          orientation="horizontal"
          onResize={handleResize}
          onDoubleClick={resetSplit}
        />

        <div style={chatStyle} className="flex min-h-0 flex-col">
          <AiChatPanel
            messages={chatMessages}
            onSend={onSendAiMessage}
            onClear={onClearAiChat}
            loading={!!loadingAction}
            aiError={aiError}
            fontSize={fontSize}
            isCollapsed={chatCollapsed}
            onToggleCollapse={toggleChat}
            composerRef={composerRef}
          />
        </div>
      </div>
    </div>
  );
}
