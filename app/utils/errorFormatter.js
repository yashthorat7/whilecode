/**
 * Formats raw C/C++ compiler or runtime errors into concise, actionable lines
 * with wrapper line-offset adjustment so line numbers match Monaco directly.
 */
export function formatConciseError(rawError, lineOffset = 0, maxLines = 3) {
  if (!rawError || typeof rawError !== 'string') return '';

  const offset = Number.isFinite(lineOffset) && lineOffset > 0 ? Math.floor(lineOffset) : 0;
  const limit = Number.isFinite(maxLines) && maxLines > 0 ? Math.floor(maxLines) : 3;

  const lines = rawError
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.trimEnd())
    .filter(Boolean);

  if (lines.length === 0) return '';

  // Keep leading header like "Compilation Error:" or "Runtime Error: ..."
  let header = '';
  const bodyLines = [...lines];
  if (/^(Compilation Error|Runtime Error|Executor Error):?/i.test(bodyLines[0])) {
    header = bodyLines.shift();
  }

  const cleaned = [];
  for (const rawLine of bodyLines) {
    // Drop noisy context lines from g++/gcc (with or without leading file path)
    if (
      /^\s*(?:In function |In file included from |from |compilation terminated\.|At global scope:|note:)/i.test(
        rawLine
      ) ||
      /main\.(?:cpp|cc|cxx|c):\s*(?:In function |At global scope:)/i.test(rawLine)
    ) {
      continue;
    }

    // Rewrite temp file path + adjust line number
    let line = rawLine.replace(
      /(?:\/tmp\/whilecode-[^/\s:]+|[\w./\\-]+)?\/?main\.(?:cpp|cc|cxx|c):(\d+):(?:\d+:)?\s*/gi,
      (_, ln) => {
        const adjusted = Math.max(1, parseInt(ln, 10) - offset);
        return `line ${adjusted}: `;
      }
    );

    // Also handle bare "<line>:<col>:" style diagnostics if present
    line = line.replace(/^(\d+):\d+:\s*/, (_, ln) => {
      const adjusted = Math.max(1, parseInt(ln, 10) - offset);
      return `line ${adjusted}: `;
    });

    // Collapse redundant whitespace
    line = line.replace(/\s+/g, ' ').trim();
    if (!line) continue;

    // Skip pure caret/source-echo lines that eat up the concise line budget
    if (/^\^|~+$|\|\s*\^/.test(line)) continue;
    if (/^\d+\s*\|/.test(line)) continue;

    cleaned.push(line);
    if (cleaned.length >= limit) break;
  }

  if (cleaned.length === 0) {
    // Fallback if filtering removed everything (e.g. a plain message)
    const fallback = bodyLines.slice(0, limit).map(l => l.trim()).filter(Boolean);
    return header ? [header, ...fallback].join('\n') : fallback.join('\n');
  }

  return header ? [header, ...cleaned].join('\n') : cleaned.join('\n');
}
