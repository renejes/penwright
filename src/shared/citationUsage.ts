/**
 * Scans project `.typ` files to count how often each bibliography citekey is
 * referenced (via `@key` or `#cite(<key>, ...)`). Pure and Node-free so both
 * Mac and iPad can run it directly.
 */

const AT_REF_RE = /(^|[^A-Za-z0-9_\\])@([A-Za-z0-9][A-Za-z0-9_.:-]*)/g;
const HASH_CITE_RE = /#cite\(\s*<([A-Za-z0-9][A-Za-z0-9_.:-]*)>/g;

/** Strip `//` line comments, `/* ... *\/` block comments, and fenced code blocks. */
export function stripTypstNonProse(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  let inFence = false;
  let blockDepth = 0;

  for (const raw of lines) {
    const trimmed = raw.trimStart();
    if (blockDepth === 0 && trimmed.startsWith('```')) {
      if (!trimmed.slice(3).includes('```')) inFence = !inFence;
      out.push('');
      continue;
    }
    if (inFence) {
      out.push('');
      continue;
    }

    let cleaned = '';
    let inInlineCode = false;
    let i = 0;
    while (i < raw.length) {
      if (blockDepth > 0) {
        if (raw[i] === '/' && raw[i + 1] === '*') {
          blockDepth++;
          i += 2;
        } else if (raw[i] === '*' && raw[i + 1] === '/') {
          blockDepth--;
          i += 2;
        } else {
          i++;
        }
        continue;
      }
      if (raw[i] === '`') {
        inInlineCode = !inInlineCode;
        i++;
        continue;
      }
      if (inInlineCode) {
        i++;
        continue;
      }
      if (raw[i] === '/' && raw[i + 1] === '*') {
        blockDepth++;
        i += 2;
        continue;
      }
      if (raw[i] === '/' && raw[i + 1] === '/') {
        const before = raw.slice(Math.max(0, i - 6), i);
        if (!/https?:$/i.test(before)) break;
      }
      cleaned += raw[i];
      i++;
    }
    out.push(cleaned);
  }
  return out.join('\n');
}

/** Extract all `@key` and `#cite(<key>)` keys from one `.typ` source string. */
export function extractReferencedKeys(
  source: string,
): Array<{ key: string; line: number; snippet: string }> {
  const cleaned = stripTypstNonProse(source);
  const lines = cleaned.split('\n');
  const hits: Array<{ key: string; line: number; snippet: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes('@') && !line.includes('#cite(')) continue;
    const snippet = line.trim().slice(0, 100);

    AT_REF_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = AT_REF_RE.exec(line)) !== null) {
      // Ignore email addresses like `user@example.com` (letter/digit right before @
      // is already excluded by `[^A-Za-z0-9_\\]`, also exclude `.@` or `-@` patterns
      // preceded by word chars inside an email).
      const beforeChar = m[1];
      const matchStart = m.index + beforeChar.length;
      if (matchStart > 0 && /[A-Za-z0-9._%+-]/.test(line[matchStart - 1])) {
        continue;
      }
      const key = m[2].replace(/[.,;:!?]+$/, '');
      if (!key) continue;
      hits.push({ key, line: i + 1, snippet });
    }

    HASH_CITE_RE.lastIndex = 0;
    while ((m = HASH_CITE_RE.exec(line)) !== null) {
      hits.push({ key: m[1], line: i + 1, snippet });
    }
  }

  return hits;
}

/** Count how many times each key is cited across all provided `.typ` files. */
export function countCitationUsage(files: Map<string, string>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [, content] of files) {
    for (const hit of extractReferencedKeys(content)) {
      counts[hit.key] = (counts[hit.key] ?? 0) + 1;
    }
  }
  return counts;
}
