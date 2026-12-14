/**
 * Cleans HTML pasted from Word, Google Docs, PDFs, or web pages before
 * ProseMirror parses it into Typst nodes.
 *
 * Keeps real document structure (headings, paragraphs, bold, italic, links,
 * lists, quotes, code, tables) while stripping noisy inline styles, Word
 * Office tags, and Google Docs' infamous `<b style="font-weight:normal">`
 * wrapper that otherwise turns entire pasted blocks bold.
 *
 * Pure string transform (no DOM needed) so it runs identically in Electron,
 * Tauri/iPad, and Node unit tests.
 */
export function cleanPastedHtml(html: string): string {
  if (!html) return '';

  let s = html
    // Strip zero-width junk that PDF/web copies often smuggle in
    .replace(/[\u200B\uFEFF]/g, '')
    // Drop HTML comments (Word StartFragment/EndFragment, conditional Office blocks)
    .replace(/<!--[\s\S]*?-->/g, '')
    // Drop non-content head/style/script blocks completely
    .replace(/<(style|script|title|xml)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(meta|link)\b[^>]*\/?>/gi, '')
    // Drop Office namespace empty tags (<o:p></o:p>)
    .replace(/<\/?o:p\b[^>]*>/gi, '');

  // Unwrap Google Docs' outer `<b style="font-weight:normal">...</b>` wrapper
  // so pasted plain text doesn't arrive completely bold.
  s = s.replace(
    /<b\b[^>]*style\s*=\s*["'][^"']*font-weight\s*:\s*(?:normal|400)[^"']*["'][^>]*>([\s\S]*?)<\/b>/gi,
    '$1',
  );

  // Strip inline styles/classes/presentation attributes from all tags, keeping
  // only semantic attributes (`href`, `colspan`, `rowspan`, `src`, `alt`).
  s = s.replace(/<([a-z][a-z0-9:-]*)(\s+[^>]*)?>/gi, (_whole, rawTag: string, rawAttrs?: string) => {
    const tag = rawTag.toLowerCase();
    // Unwrap pure presentational wrappers (`<font>`, `<span>`)
    if (tag === 'font' || tag === 'span') return '';
    if (!rawAttrs) return `<${tag}>`;

    const kept: string[] = [];
    const attrRe = /\b(href|src|alt|colspan|rowspan)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    for (const m of rawAttrs.matchAll(attrRe)) {
      const name = m[1].toLowerCase();
      const val = m[2] ?? m[3] ?? '';
      if (name === 'href' && /^\s*javascript:/i.test(val)) continue;
      kept.push(`${name}="${val.replace(/"/g, '&quot;')}"`);
    }
    return kept.length > 0 ? `<${tag} ${kept.join(' ')}>` : `<${tag}>`;
  });

  // Remove closing tags for unwrapped `font` / `span` wrappers
  s = s.replace(/<\/(?:font|span)>/gi, '');

  return s;
}
