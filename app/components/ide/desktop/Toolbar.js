import { Download, Moon, Sun, PanelRight, Clock } from 'lucide-react';
import Button from '../../ui/Button';
import SegmentedButton from '../../ui/SegmentedButton';
import { FONT_SIZE_RANGE } from '@/app/utils/constants';

export default function Toolbar({
  fontSize,
  setFontSize,
  showRightPane,
  setShowRightPane,
  onDownload,
  isSaveModalOpen,
  theme,
  toggleTheme,
  timer,
}) {
  return (
    <div className="mb-2 flex h-7 shrink-0 items-center justify-end gap-2">
      {/* Desktop-only persistent expanding Timer capsule */}
      {timer && (
        <div className="hidden md:flex">
          <div
            className="timer-capsule"
            style={{ width: timer.isExpanded ? 74 : 28 }}
            onDoubleClick={timer.resetAndCollapse}
            title="Timer"
          >
            <button
              type="button"
              onClick={timer.toggleExpand}
              className="flex h-full w-[26px] shrink-0 items-center justify-center transition-colors hover:text-zinc-200"
              title="Timer"
            >
              <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={timer.toggleRunning}
              className={`flex h-full items-center pr-2 font-mono text-xs tabular-nums transition-opacity duration-150 ${
                timer.isExpanded ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
              style={{ color: timer.isRunning ? 'var(--text-primary)' : 'var(--text-muted)' }}
              title="Timer"
            >
              {timer.formatted}
            </button>
          </div>
        </div>
      )}

      <SegmentedButton>
        <button
          type="button"
          onClick={onDownload}
          className="seg-cell"
          style={isSaveModalOpen ? { color: 'var(--text-primary)' } : undefined}
          title="Download"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
        <div className="seg-cell group relative select-none">
          <span className="z-0 text-xs transition-colors" style={{ color: 'var(--text-muted)' }}>
            {fontSize}
          </span>
          <div className="absolute inset-0 flex">
            <button
              type="button"
              className="flex-1"
              onClick={() => setFontSize(s => Math.max(FONT_SIZE_RANGE.min, s - 1))}
              title="Decrease size"
            />
            <button
              type="button"
              className="flex-1"
              onClick={() => setFontSize(s => Math.min(FONT_SIZE_RANGE.max, s + 1))}
              title="Increase size"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="seg-cell"
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        >
          {theme === 'dark' ? (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>
        <button
          type="button"
          onClick={() => setShowRightPane(p => !p)}
          className="seg-cell"
          title="Right panel"
        >
          <PanelRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </SegmentedButton>

      <Button
        href="https://github.com/yashthorat7/whilecode"
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
        </svg>
      </Button>
    </div>
  );
}
