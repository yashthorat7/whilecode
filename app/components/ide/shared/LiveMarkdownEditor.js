'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { renderSafeMarkup, looksLikeMarkupBlock } from '@/app/utils/safeMarkup';

function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function SafeImage({ alt, src }) {
  const [failed, setFailed] = useState(false);

  if (!isSafeHttpUrl(src) || failed) {
    return <span className="text-zinc-500">[image: {alt || src}]</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src.trim()}
      alt={alt || ''}
      loading="lazy"
      onError={() => setFailed(true)}
      className="my-1 max-h-64 max-w-full object-contain"
    />
  );
}

function renderInline(text, keyPrefix = 'in') {
  if (!text) return null;
  const parts = [];
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g;

  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key}
          className="font-mono opacity-90"
          style={{ fontSize: 'inherit', color: 'var(--text-primary)' }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      parts.push(
        <strong key={key} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      parts.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('![')) {
      const m = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (m) {
        parts.push(<SafeImage key={key} alt={m[1]} src={m[2]} />);
      } else {
        parts.push(token);
      }
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m && isSafeHttpUrl(m[2])) {
        parts.push(
          <a
            key={key}
            href={m[2].trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline underline-offset-2"
            onClick={e => e.stopPropagation()}
          >
            {m[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else {
      parts.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function splitMarkdownBlocks(markdown) {
  if (!markdown) return [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    if (/^```/.test(line.trim())) {
      const start = i;
      const fenceLang = line.trim().replace(/^```/, '').trim().toLowerCase();
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        i++;
      }
      if (i < lines.length) i++;
      const type = fenceLang === 'svg' || fenceLang === 'html' ? 'markup-fence' : 'code';
      blocks.push({
        type,
        lang: fenceLang,
        startLine: start,
        endLine: i - 1,
        raw: lines.slice(start, i).join('\n'),
      });
      continue;
    }

    if (looksLikeMarkupBlock(line)) {
      const start = i;
      const tagMatch = line.trim().match(/^<([a-zA-Z][a-zA-Z0-9]*)\b/);
      const tagName = tagMatch ? tagMatch[1].toLowerCase() : '';
      const closeRe = tagName ? new RegExp(`</${tagName}\\s*>`, 'i') : null;
      const selfClosing = /\/>\s*$/.test(line.trim()) || tagName === 'hr';

      if (selfClosing || (closeRe && closeRe.test(line))) {
        i++;
      } else {
        i++;
        while (i < lines.length) {
          if (closeRe && closeRe.test(lines[i])) {
            i++;
            break;
          }
          if (!closeRe && lines[i].trim() === '') break;
          i++;
        }
      }
      blocks.push({
        type: 'markup',
        startLine: start,
        endLine: i - 1,
        raw: lines.slice(start, i).join('\n'),
      });
      continue;
    }

    if (/^(?:---+|\*\*\*+|___+)\s*$/.test(line.trim())) {
      blocks.push({ type: 'hr', startLine: i, endLine: i, raw: line });
      i++;
      continue;
    }

    if (/^#{1,3}\s+/.test(line)) {
      blocks.push({ type: 'heading', startLine: i, endLine: i, raw: line });
      i++;
      continue;
    }

    if (/^!\[[^\]]*\]\([^)]+\)\s*$/.test(line.trim())) {
      blocks.push({ type: 'image', startLine: i, endLine: i, raw: line });
      i++;
      continue;
    }

    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]+\s*$/.test(lines[i + 1])
    ) {
      const start = i;
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        i++;
      }
      blocks.push({
        type: 'table',
        startLine: start,
        endLine: i - 1,
        raw: lines.slice(start, i).join('\n'),
      });
      continue;
    }

    if (/^\s*>/.test(line)) {
      const start = i;
      i++;
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        i++;
      }
      blocks.push({
        type: 'blockquote',
        startLine: start,
        endLine: i - 1,
        raw: lines.slice(start, i).join('\n'),
      });
      continue;
    }

    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
      const start = i;
      i++;
      while (i < lines.length && /^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i])) {
        i++;
      }
      blocks.push({
        type: 'list',
        startLine: start,
        endLine: i - 1,
        raw: lines.slice(start, i).join('\n'),
      });
      continue;
    }

    const start = i;
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^```/.test(lines[i].trim()) &&
      !looksLikeMarkupBlock(lines[i]) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i]) &&
      !/^(?:---+|\*\*\*+|___+)\s*$/.test(lines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)]+\)\s*$/.test(lines[i].trim())
    ) {
      i++;
    }
    blocks.push({
      type: 'paragraph',
      startLine: start,
      endLine: i - 1,
      raw: lines.slice(start, i).join('\n'),
    });
  }

  return blocks;
}

function renderBlock(block, fontSize) {
  switch (block.type) {
    case 'markup-fence': {
      const lines = block.raw.split('\n');
      const bodyLines = lines.slice(1);
      if (bodyLines.length > 0 && /^```/.test(bodyLines[bodyLines.length - 1].trim())) {
        bodyLines.pop();
      }
      const markup = bodyLines.join('\n');
      const rendered = renderSafeMarkup(markup, `mf-${block.startLine}`);
      if (rendered) {
        return <div className="my-1 overflow-x-auto">{rendered}</div>;
      }
      return (
        <pre
          className="overflow-x-auto whitespace-pre border-l-2 border-subtle pl-2.5 font-mono"
          style={{
            fontSize,
            color: 'var(--text-primary)',
            lineHeight: 1.6,
          }}
        >
          {markup}
        </pre>
      );
    }

    case 'markup': {
      const rendered = renderSafeMarkup(block.raw, `mk-${block.startLine}`);
      if (rendered) {
        return <div className="my-1 overflow-x-auto">{rendered}</div>;
      }
      return (
        <div className="whitespace-pre-wrap" style={{ fontSize, lineHeight: 1.6 }}>
          {block.raw}
        </div>
      );
    }

    case 'heading': {
      const match = block.raw.match(/^(#{1,3})\s+(.*)$/);
      const level = match ? match[1].length : 1;
      const content = match ? match[2] : block.raw;
      const scale = level === 1 ? 1.15 : level === 2 ? 1.07 : 1;
      return (
        <div
          style={{
            fontSize: Math.round(fontSize * scale),
            color: 'var(--text-primary)',
            lineHeight: 1.6,
            letterSpacing: '-0.01em',
          }}
          className="font-semibold"
        >
          {renderInline(content, `h-${block.startLine}`)}
        </div>
      );
    }

    case 'hr':
      return <hr className="my-2 border-t border-subtle opacity-70" />;

    case 'image': {
      const m = block.raw.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      return m ? <SafeImage alt={m[1]} src={m[2]} /> : <div>{block.raw}</div>;
    }

    case 'code': {
      const lines = block.raw.split('\n');
      const bodyLines = lines.slice(1);
      if (bodyLines.length > 0 && /^```/.test(bodyLines[bodyLines.length - 1].trim())) {
        bodyLines.pop();
      }
      return (
        <pre
          className="overflow-x-auto whitespace-pre border-l-2 border-subtle pl-2.5 font-mono"
          style={{
            fontSize,
            color: 'var(--text-primary)',
            lineHeight: 1.6,
          }}
        >
          {bodyLines.join('\n')}
        </pre>
      );
    }

    case 'blockquote': {
      const clean = block.raw
        .split('\n')
        .map(l => l.replace(/^\s*>\s?/, ''))
        .join('\n');
      return (
        <blockquote
          className="border-l-2 border-zinc-500/40 pl-2.5 whitespace-pre-wrap text-zinc-400"
          style={{ fontSize, lineHeight: 1.6 }}
        >
          {renderInline(clean, `bq-${block.startLine}`)}
        </blockquote>
      );
    }

    case 'list': {
      const items = block.raw.split('\n');
      return (
        <div className="space-y-0.5" style={{ fontSize, lineHeight: 1.6 }}>
          {items.map((item, idx) => {
            const taskMatch = item.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/);
            if (taskMatch) {
              const checked = taskMatch[1].toLowerCase() === 'x';
              return (
                <div key={idx} className="flex items-start gap-1.5">
                  <span className="shrink-0 text-zinc-500">{checked ? '[x]' : '[ ]'}</span>
                  <span className={checked ? 'text-zinc-500 line-through' : ''}>
                    {renderInline(taskMatch[2], `li-${block.startLine}-${idx}`)}
                  </span>
                </div>
              );
            }
            const ordMatch = item.match(/^\s*(\d+\.)\s+(.*)$/);
            if (ordMatch) {
              return (
                <div key={idx} className="flex items-start gap-1.5">
                  <span className="shrink-0 text-zinc-500">{ordMatch[1]}</span>
                  <span>{renderInline(ordMatch[2], `li-${block.startLine}-${idx}`)}</span>
                </div>
              );
            }
            const unMatch = item.match(/^\s*[-*+]\s+(.*)$/);
            return (
              <div key={idx} className="flex items-start gap-1.5">
                <span className="shrink-0 text-zinc-500">-</span>
                <span>
                  {renderInline(unMatch ? unMatch[1] : item, `li-${block.startLine}-${idx}`)}
                </span>
              </div>
            );
          })}
        </div>
      );
    }

    case 'table': {
      const rows = block.raw.split('\n').map(r =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map(cell => cell.trim())
      );
      const header = rows[0] || [];
      const body = rows.slice(2);
      return (
        <div className="my-1 overflow-x-auto">
          <table
            className="w-full border-collapse text-left"
            style={{ fontSize, lineHeight: 1.6 }}
          >
            <thead>
              <tr>
                {header.map((cell, ci) => (
                  <th
                    key={ci}
                    className="border-b border-subtle px-2 py-1 font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {renderInline(cell, `th-${block.startLine}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="border-b border-subtle px-2 py-1 opacity-90">
                      {renderInline(cell, `td-${block.startLine}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    default:
      return (
        <div className="whitespace-pre-wrap" style={{ fontSize, lineHeight: 1.6 }}>
          {renderInline(block.raw, `p-${block.startLine}`)}
        </div>
      );
  }
}

function AutoSizeTextarea({ value, onChange, onBlur, onKeyDown, fontSize, placeholder }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, fontSize]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={e => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      spellCheck={false}
      rows={1}
      style={{
        fontSize,
        color: 'var(--text-primary)',
        lineHeight: 1.6,
      }}
      className="m-0 block w-full resize-none overflow-hidden bg-transparent p-0 font-mono outline-none placeholder:text-zinc-500 placeholder:opacity-50"
    />
  );
}

export default function LiveMarkdownEditor({ value = '', onChange, fontSize = 14, mode = 'md' }) {
  const [editingIndex, setEditingIndex] = useState(null);
  const [insertAfterIndex, setInsertAfterIndex] = useState(null);
  const [appendSeq, setAppendSeq] = useState(0);
  const [draft, setDraft] = useState('');

  const lastInternalValueRef = useRef(value);
  const skipNextBlurRef = useRef(false);

  const blocks = useMemo(() => splitMarkdownBlocks(value), [value]);

  const emitChange = nextValue => {
    lastInternalValueRef.current = nextValue;
    onChange(nextValue);
  };

  useEffect(() => {
    setEditingIndex(null);
    setInsertAfterIndex(null);
    setDraft('');
  }, [mode]);

  useEffect(() => {
    if (value !== lastInternalValueRef.current) {
      lastInternalValueRef.current = value;
      setEditingIndex(null);
      setInsertAfterIndex(null);
      setDraft('');
    }
  }, [value]);

  const hasTextSelection = () => {
    if (typeof window === 'undefined') return false;
    const sel = window.getSelection();
    return !!sel && sel.toString().length > 0;
  };

  const commitBlock = (index, openNext = false) => {
    if (index === null || index < 0 || index >= blocks.length) {
      setEditingIndex(null);
      return;
    }
    const lines = (value || '').replace(/\r\n/g, '\n').split('\n');
    const target = blocks[index];
    const replacementLines = draft.replace(/\r\n/g, '\n').split('\n');
    lines.splice(target.startLine, target.endLine - target.startLine + 1, ...replacementLines);
    const nextValue = lines.join('\n');
    emitChange(nextValue);

    if (openNext) {
      skipNextBlurRef.current = true;
      setDraft('');
      if (index === blocks.length - 1) {
        setInsertAfterIndex(null);
        setEditingIndex(-2);
        setAppendSeq(s => s + 1);
      } else {
        setEditingIndex(null);
        const nextBlockCount = splitMarkdownBlocks(nextValue).length;
        const delta = Math.max(0, nextBlockCount - blocks.length);
        setInsertAfterIndex(index + delta);
      }
    } else {
      setEditingIndex(null);
    }
  };

  const commitInsertAfter = (afterIdx, openNext = false) => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setInsertAfterIndex(null);
      setDraft('');
      return;
    }
    const target = blocks[afterIdx];
    if (!target) {
      setInsertAfterIndex(null);
      setDraft('');
      return;
    }
    const lines = (value || '').replace(/\r\n/g, '\n').split('\n');
    const insertLines = ['', ...draft.replace(/\r\n/g, '\n').split('\n'), ''];
    lines.splice(target.endLine + 1, 0, ...insertLines);
    const nextValue = lines.join('\n').replace(/\n{3,}/g, '\n\n');
    emitChange(nextValue);

    if (openNext) {
      skipNextBlurRef.current = true;
      setDraft('');
      const nextBlockCount = splitMarkdownBlocks(nextValue).length;
      const delta = Math.max(1, nextBlockCount - blocks.length);
      setInsertAfterIndex(afterIdx + delta);
      setAppendSeq(s => s + 1);
    } else {
      setInsertAfterIndex(null);
      setDraft('');
    }
  };

  const handleSafeBlur = fn => {
    if (skipNextBlurRef.current) {
      skipNextBlurRef.current = false;
      return;
    }
    fn();
  };

  if (mode === 'raw') {
    return (
      <textarea
        style={{ fontSize, lineHeight: 1.6 }}
        className="notes-textarea"
        placeholder="Notes..."
        value={value || ''}
        onChange={e => emitChange(e.target.value)}
        spellCheck={false}
      />
    );
  }

  if (!value || !value.trim() || blocks.length === 0) {
    return (
      <div
        className="notes-textarea cursor-text"
        style={{ fontSize, lineHeight: 1.6 }}
        onClick={() => {
          if (hasTextSelection()) return;
          setDraft('');
          setEditingIndex(-1);
        }}
      >
        {editingIndex === -1 ? (
          <AutoSizeTextarea
            value={draft}
            onChange={setDraft}
            onBlur={() =>
              handleSafeBlur(() => {
                if (draft.trim()) emitChange(draft);
                setEditingIndex(null);
              })
            }
            onKeyDown={e => {
              const isFence = draft.trimStart().startsWith('```');
              if (e.key === 'Escape') {
                e.preventDefault();
                skipNextBlurRef.current = true;
                if (draft.trim()) emitChange(draft);
                setEditingIndex(null);
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                skipNextBlurRef.current = true;
                if (draft.trim()) emitChange(draft);
                setEditingIndex(null);
              } else if (e.key === 'Enter' && !e.shiftKey && !isFence) {
                e.preventDefault();
                skipNextBlurRef.current = true;
                if (draft.trim()) {
                  emitChange(draft);
                  setDraft('');
                  setInsertAfterIndex(null);
                  setEditingIndex(-2);
                  setAppendSeq(s => s + 1);
                } else {
                  setEditingIndex(null);
                }
              }
            }}
            fontSize={fontSize}
            placeholder="Notes..."
          />
        ) : (
          <span className="text-zinc-500 opacity-50" style={{ fontSize }}>
            Notes...
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto p-2 select-text">
      <div className="space-y-2">
        {blocks.map((block, index) => (
          <div key={`${block.type}-${block.startLine}-${index}`}>
            {editingIndex === index ? (
              <AutoSizeTextarea
                value={draft}
                onChange={setDraft}
                onBlur={() => handleSafeBlur(() => commitBlock(index, false))}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    skipNextBlurRef.current = true;
                    commitBlock(index, false);
                  } else if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    block.type !== 'code' &&
                    block.type !== 'markup-fence' &&
                    block.type !== 'markup' &&
                    block.type !== 'list' &&
                    block.type !== 'table'
                  ) {
                    e.preventDefault();
                    commitBlock(index, true);
                  } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    skipNextBlurRef.current = true;
                    commitBlock(index, false);
                  }
                }}
                fontSize={fontSize}
              />
            ) : (
              <div
                onClick={() => {
                  if (hasTextSelection()) return;
                  setInsertAfterIndex(null);
                  setDraft(block.raw);
                  setEditingIndex(index);
                }}
                className="cursor-text"
                style={{ color: 'var(--text-primary)' }}
              >
                {renderBlock(block, fontSize)}
              </div>
            )}

            {insertAfterIndex === index && (
              <div className="mt-2">
                <AutoSizeTextarea
                  key={`ins-${index}-${appendSeq}`}
                  value={draft}
                  onChange={setDraft}
                  onBlur={() => handleSafeBlur(() => commitInsertAfter(index, false))}
                  onKeyDown={e => {
                    const isFence = draft.trimStart().startsWith('```');
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      skipNextBlurRef.current = true;
                      commitInsertAfter(index, false);
                    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      skipNextBlurRef.current = true;
                      commitInsertAfter(index, false);
                    } else if (e.key === 'Enter' && !e.shiftKey && !isFence) {
                      e.preventDefault();
                      commitInsertAfter(index, true);
                    }
                  }}
                  fontSize={fontSize}
                  placeholder=""
                />
              </div>
            )}
          </div>
        ))}
      </div>
      <div
        className="mt-2 min-h-[2rem] cursor-text"
        onClick={() => {
          if (hasTextSelection()) return;
          if (editingIndex !== -2) {
            setInsertAfterIndex(null);
            setDraft('');
            setEditingIndex(-2);
            setAppendSeq(s => s + 1);
          }
        }}
      >
        {editingIndex === -2 && (
          <AutoSizeTextarea
            key={`append-${appendSeq}`}
            value={draft}
            onChange={setDraft}
            onBlur={() =>
              handleSafeBlur(() => {
                if (draft.trim()) {
                  emitChange(`${(value || '').replace(/\s*$/, '')}\n\n${draft}`);
                }
                setEditingIndex(null);
              })
            }
            onKeyDown={e => {
              const isFence = draft.trimStart().startsWith('```');
              if (e.key === 'Escape') {
                e.preventDefault();
                skipNextBlurRef.current = true;
                if (draft.trim()) {
                  emitChange(`${(value || '').replace(/\s*$/, '')}\n\n${draft}`);
                }
                setEditingIndex(null);
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                skipNextBlurRef.current = true;
                if (draft.trim()) {
                  emitChange(`${(value || '').replace(/\s*$/, '')}\n\n${draft}`);
                }
                setEditingIndex(null);
              } else if (e.key === 'Enter' && !e.shiftKey && !isFence) {
                e.preventDefault();
                skipNextBlurRef.current = true;
                if (draft.trim()) {
                  emitChange(`${(value || '').replace(/\s*$/, '')}\n\n${draft}`);
                  setDraft('');
                  setEditingIndex(-2);
                  setAppendSeq(s => s + 1);
                } else {
                  setEditingIndex(null);
                }
              }
            }}
            fontSize={fontSize}
            placeholder=""
          />
        )}
      </div>
    </div>
  );
}
