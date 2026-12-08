/**
 * Matches editor headings against PDF outline entries to attach real Typst
 * page numbers (`S. 4` / `p. 4`) to headings without faking page breaks.
 *
 * Pure & dependency-free so unit tests and ProseMirror decorations share it.
 */

export interface HeadingPageEntry {
  key: string;
  page: number;
}

/**
 * Normalizes a heading title from either the editor (may carry a trailing
 * Typst `<label>`) or a PDF bookmark (may carry leading section numbering like
 * `"2.1 "` or `"III. "`). Preserves Unicode letters (ä, ö, ü, ß, accented).
 */
export function normalizeHeadingKey(raw: string): string {
  return (raw || '')
    .replace(/\s*<[^<>\s]+>\s*$/, '')
    .trim()
    .replace(/^(?:\d+(?:\.\d+)*\.?|[IVXLCDM]+\.)\s+/, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Resolves a 1-based page number for each editor heading in order.
 * Matching advances a cursor through `pdfEntries` so repeated headings in a
 * multi-chapter project (e.g. multiple `"Fazit"` sections) stay aligned in
 * document order instead of all collapsing onto the first hit.
 */
export function matchHeadingPages(
  editorHeadings: readonly string[],
  pdfEntries: readonly HeadingPageEntry[],
): (number | null)[] {
  if (editorHeadings.length === 0 || pdfEntries.length === 0) {
    return editorHeadings.map(() => null);
  }

  let cursor = 0;
  const result: (number | null)[] = [];

  for (const rawTitle of editorHeadings) {
    const want = normalizeHeadingKey(rawTitle);
    if (!want) {
      result.push(null);
      continue;
    }

    // 1. Exact normalized match from current cursor onward.
    let idx = -1;
    for (let i = cursor; i < pdfEntries.length; i++) {
      if (pdfEntries[i].key === want) { idx = i; break; }
    }
    // 2. Substring fallback from current cursor onward (handles prefixed or
    //    slightly decorated PDF bookmark titles).
    if (idx === -1) {
      for (let i = cursor; i < pdfEntries.length; i++) {
        const k = pdfEntries[i].key;
        if (k.length > 0 && (k.includes(want) || want.includes(k))) { idx = i; break; }
      }
    }
    // 3. Final fallback: search from the start in case the open chapter sits
    //    earlier than a previously matched entry.
    if (idx === -1 && cursor > 0) {
      for (let i = 0; i < cursor; i++) {
        if (pdfEntries[i].key === want) { idx = i; break; }
      }
    }

    if (idx >= 0) {
      result.push(pdfEntries[idx].page);
      cursor = idx + 1;
    } else {
      result.push(null);
    }
  }

  return result;
}
