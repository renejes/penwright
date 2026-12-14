/**
 * Typst comments inside markup, split out so a sentence can stay a sentence.
 *
 * A line comment eats the rest of its line. A block comment does not nest:
 * the first closer ends it. https and http URLs are not comments, and an
 * escaped slash is not one either. An unclosed block comment returns null —
 * the caller keeps the block verbatim rather than guessing where it ends.
 */

export type MarkupPiece =
  | { kind: 'text'; text: string }
  | { kind: 'comment'; form: 'line' | 'block'; body: string };

export function splitMarkupComments(src: string): MarkupPiece[] | null {
  const out: MarkupPiece[] = [];
  let buf = '';
  const flush = () => {
    if (buf) out.push({ kind: 'text', text: buf });
    buf = '';
  };

  let i = 0;
  while (i < src.length) {
    if (src[i] === '\\' && i + 1 < src.length) {
      buf += src[i] + src[i + 1];
      i += 2;
      continue;
    }
    if (src[i] === '`') {
      let ticks = 1;
      while (src[i + ticks] === '`') ticks++;
      let j = i + ticks;
      let closed = -1;
      while (j < src.length) {
        if (src[j] === '`') {
          let run = 1;
          while (src[j + run] === '`') run++;
          if (run === ticks) { closed = j + run; break; }
          j += run;
        } else {
          j++;
        }
      }
      if (closed !== -1) {
        buf += src.slice(i, closed);
        i = closed;
        continue;
      }
    }
    if (src.startsWith('https://', i) || src.startsWith('http://', i)) {
      const m = /^https?:\/\/\S*/.exec(src.slice(i));
      const url = m ? m[0] : src.slice(i, i + (src.startsWith('https://', i) ? 8 : 7));
      buf += url;
      i += url.length;
      continue;
    }
    if (src.startsWith('//', i)) {
      flush();
      const nl = src.indexOf('\n', i);
      const end = nl === -1 ? src.length : nl;
      out.push({ kind: 'comment', form: 'line', body: src.slice(i + 2, end) });
      i = end;
      if (src[i] === '\n') i++;
      continue;
    }
    if (src.startsWith('/*', i)) {
      // Typst block comments nest: track depth instead of stopping at the first `*/`.
      let depth = 1;
      let j = i + 2;
      while (j < src.length && depth > 0) {
        if (src[j] === '/' && src[j + 1] === '*') { depth++; j += 2; }
        else if (src[j] === '*' && src[j + 1] === '/') { depth--; j += 2; }
        else { j++; }
      }
      if (depth !== 0) return null;
      flush();
      out.push({ kind: 'comment', form: 'block', body: src.slice(i + 2, j - 2) });
      i = j;
      continue;
    }
    buf += src[i];
    i++;
  }
  flush();
  return out;
}

/** True when nothing but comments and whitespace remains. */
export function isCommentOnly(src: string): boolean {
  const parts = splitMarkupComments(src);
  if (!parts || parts.length === 0) return false;
  return parts.every((p) => p.kind === 'comment' || p.text.trim() === '');
}

/**
 * The same text with comments removed, for "does a `#` or `$` survive
 * outside a comment?". Null when a block comment is unclosed.
 */
export function withoutMarkupComments(src: string): string | null {
  const parts = splitMarkupComments(src);
  if (!parts) return null;
  return parts.map((p) => (p.kind === 'text' ? p.text : '')).join('');
}
