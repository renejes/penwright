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
      const close = src.indexOf('*/', i + 2);
      if (close === -1) return null;
      flush();
      out.push({ kind: 'comment', form: 'block', body: src.slice(i + 2, close) });
      i = close + 2;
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
