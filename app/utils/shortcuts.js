export const SHORTCUTS = [
  {
    id: 'shortcuts',
    keys: 'Ctrl + /',
    macKeys: 'Cmd + /',
    description: 'Toggle keyboard shortcuts overlay',
  },
  {
    id: 'rightPane',
    keys: 'Ctrl + ]',
    macKeys: 'Cmd + ]',
    description: 'Toggle right sidebar (Notes & AI)',
  },
  {
    id: 'ioDock',
    keys: 'Ctrl + J',
    macKeys: 'Cmd + J',
    description: 'Toggle bottom Input / Output dock',
  },
  {
    id: 'runCode',
    keys: 'Ctrl + Enter',
    macKeys: 'Cmd + Enter',
    description: 'Run code against test cases',
  },
  {
    id: 'export',
    keys: 'Ctrl + S',
    macKeys: 'Cmd + S',
    description: 'Toggle export / save modal',
  },
  {
    id: 'focusAi',
    keys: 'Ctrl + K',
    macKeys: 'Cmd + K',
    description: 'Focus AI chat composer',
  },
  {
    id: 'theme',
    keys: 'Ctrl + Shift + L',
    macKeys: 'Cmd + Shift + L',
    description: 'Toggle dark / light theme',
  },
  {
    id: 'notesMode',
    keys: 'Ctrl + Shift + M',
    macKeys: 'Cmd + Shift + M',
    description: 'Toggle Notes MD / Raw mode',
  },
  {
    id: 'notesCollapse',
    keys: 'Ctrl + Shift + E',
    macKeys: 'Cmd + Shift + E',
    description: 'Collapse / expand Notes panel',
  },
  {
    id: 'aiCollapse',
    keys: 'Ctrl + Shift + A',
    macKeys: 'Cmd + Shift + A',
    description: 'Collapse / expand AI panel',
  },
  {
    id: 'escape',
    keys: 'Esc',
    macKeys: 'Esc',
    description: 'Close overlay or exit active edit block',
  },
];

export function formatShortcutsForPrompt() {
  return SHORTCUTS.map(s => `- ${s.keys} (macOS: ${s.macKeys}): ${s.description}`).join('\n');
}
