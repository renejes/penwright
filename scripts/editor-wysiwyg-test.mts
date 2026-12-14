import assert from 'node:assert/strict';
import { deserializeTypst } from '../src/editor/lib/deserializer.ts';
import { serializeTypst } from '../src/editor/lib/serializer.ts';
import { formatEditorCitation, type EditorCitationEntry } from '../src/shared/citationDisplay.ts';
import { buildBundledFontFaces, editorStyleToCssVars } from '../src/shared/editorStyle.ts';
import { buildExportModel } from '../src/shared/exportContext.ts';
import { matchHeadingPages, normalizeHeadingKey } from '../src/shared/headingPageMatch.ts';
import { cleanPastedHtml } from '../src/shared/pasteClean.ts';
import { DEFAULT_PROJECT_STYLE, sanitizeProjectStyle } from '../src/shared/styleTypes.ts';

let passed = 0;
function check(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

const ENTRIES: EditorCitationEntry[] = [
  { citekey: 'mueller2024', author: 'Müller, Anna', title: 'Typografie im Studium', year: '2024' },
  { citekey: 'bender2021', author: 'Bender, Emily M. and Gebru, Timnit and McMillan-Major, Angelina', title: 'On the Dangers of Stochastic Parrots', year: '2021' },
  { citekey: 'org2023', author: '{Deutsche Forschungsgemeinschaft}', title: 'Leitlinien', year: '2023' },
];

console.log('\ncitationDisplay');

check('parenthetical single author', () => {
  const r = formatEditorCitation({ citekey: 'mueller2024', entries: ENTRIES });
  assert.equal(r.resolved, true);
  assert.equal(r.text, '(Müller, 2024)');
});

check('parenthetical multi-author with page supplement', () => {
  const r = formatEditorCitation({ citekey: 'bender2021', supplement: 'S. 12', entries: ENTRIES });
  assert.equal(r.resolved, true);
  assert.equal(r.text, '(Bender et al., 2021, S. 12)');
});

check('prose form renders Author (Year, locator)', () => {
  const r = formatEditorCitation({ citekey: 'mueller2024', form: 'prose', supplement: 'S. 45', entries: ENTRIES });
  assert.equal(r.resolved, true);
  assert.equal(r.text, 'Müller (2024, S. 45)');
});

check('year form renders bare year + locator', () => {
  const r = formatEditorCitation({ citekey: 'mueller2024', form: 'year', supplement: 'S. 9', entries: ENTRIES });
  assert.equal(r.resolved, true);
  assert.equal(r.text, '2024, S. 9');
});

check('author form renders bare author', () => {
  const r = formatEditorCitation({ citekey: 'bender2021', form: 'author', entries: ENTRIES });
  assert.equal(r.resolved, true);
  assert.equal(r.text, 'Bender et al.');
});

check('strips BibTeX braces from corporate author', () => {
  const r = formatEditorCitation({ citekey: 'org2023', entries: ENTRIES });
  assert.equal(r.text, '(Deutsche Forschungsgemeinschaft, 2023)');
});

check('uses fallbackLabel when bib not yet loaded', () => {
  const r = formatEditorCitation({ citekey: 'smith2020', fallbackLabel: 'Smith (2020)', entries: [] });
  assert.equal(r.resolved, true);
  assert.equal(r.text, '(Smith, 2020)');
});

check('marks unknown citekey as unresolved', () => {
  const r = formatEditorCitation({ citekey: 'missing2025', supplement: 'S. 3', entries: ENTRIES });
  assert.equal(r.resolved, false);
  assert.equal(r.text, '@missing2025, S. 3');
});

console.log('\neditorStyle');

check('maps ProjectStyle tokens to --ed-* CSS vars', () => {
  const style = sanitizeProjectStyle({
    ...DEFAULT_PROJECT_STYLE,
    colors: { ...DEFAULT_PROJECT_STYLE.colors, primary: '#1e3a5f', accent: '#c2410c', background: '#fdfbf7', text: '#1f2937' },
    fonts: { body: 'Crimson Pro', heading: 'Inter', code: 'JetBrains Mono' },
    scale: { base: '11pt', leading: '0.7em', paragraphSpacing: '1.2em', firstLineIndent: '1.5em' },
    custom: { preamble: '#set par(justify: true)' },
  });
  const vars = editorStyleToCssVars(style);
  assert.equal(vars['--ed-color-primary'], '#1e3a5f');
  assert.equal(vars['--ed-color-bg'], '#fdfbf7');
  assert.match(vars['--ed-font-body'], /^"Crimson Pro"/);
  assert.match(vars['--ed-font-heading'], /^"Inter"/);
  assert.equal(vars['--ed-par-align'], 'justify');
  assert.equal(vars['--ed-par-indent'], '1.5em');
  assert.ok(parseFloat(vars['--ed-h1-size']) > parseFloat(vars['--ed-h2-size']));
  assert.ok(parseFloat(vars['--ed-h2-size']) > parseFloat(vars['--ed-h3-size']));
});

check('merges chapter section-style overlay onto base style', () => {
  const style = sanitizeProjectStyle({
    ...DEFAULT_PROJECT_STYLE,
    colors: { ...DEFAULT_PROJECT_STYLE.colors, accent: '#111111' },
    sections: [{
      id: 'essay',
      name: 'Essay',
      colors: { accent: '#991b1b' },
      fonts: { body: 'Spectral' },
      scaleBase: '',
      scaleLeading: '',
      headings: {},
      columns: null,
    }],
  });
  const vars = editorStyleToCssVars(style, 'essay');
  assert.equal(vars['--ed-color-accent'], '#991b1b');
  assert.match(vars['--ed-font-body'], /^"Spectral"/);
});

check('builds @font-face rules for variable and static bundled fonts', () => {
  const css = buildBundledFontFaces([
    { family: 'Inter', slug: 'Inter', files: ['Inter[opsz,wght].ttf', 'Inter-Italic[opsz,wght].ttf'] },
    { family: 'Spectral', slug: 'Spectral', files: ['Spectral-Regular.ttf', 'Spectral-BoldItalic.ttf'] },
  ]);
  assert.match(css, /font-family: "Inter";.*font-weight: 100 900; font-style: normal;/);
  assert.match(css, /font-family: "Inter";.*font-weight: 100 900; font-style: italic;/);
  assert.match(css, /font-family: "Spectral";.*font-weight: 400; font-style: normal;/);
  assert.match(css, /font-family: "Spectral";.*font-weight: 700; font-style: italic;/);
  assert.match(css, /penwright-font:\/\/Inter\/Inter%5Bopsz%2Cwght%5D\.ttf/);
});

check('derives paper width and margins from layout preset', () => {
  const a4 = editorStyleToCssVars(sanitizeProjectStyle({
    ...DEFAULT_PROJECT_STYLE,
    layout: { ...DEFAULT_PROJECT_STYLE.layout, paper: 'a4', orientation: 'portrait', margin: '2.5cm' },
  }));
  const a5 = editorStyleToCssVars(sanitizeProjectStyle({
    ...DEFAULT_PROJECT_STYLE,
    layout: { ...DEFAULT_PROJECT_STYLE.layout, paper: 'a5', orientation: 'portrait', margin: '1.8cm' },
  }));
  const land = editorStyleToCssVars(sanitizeProjectStyle({
    ...DEFAULT_PROJECT_STYLE,
    layout: { ...DEFAULT_PROJECT_STYLE.layout, paper: 'a4', orientation: 'landscape', margin: '2.5cm' },
  }));
  assert.equal(a4['--ed-page-width'], '794px');
  assert.ok(parseInt(a5['--ed-page-width'], 10) < parseInt(a4['--ed-page-width'], 10));
  assert.ok(parseInt(land['--ed-page-width'], 10) > parseInt(a4['--ed-page-width'], 10));
  assert.ok(parseInt(a4['--ed-page-pad-x'], 10) >= 54);
});

console.log('\nheadingPageMatch');

check('normalizes numbered bookmarks, Typst labels, and umlauts', () => {
  assert.equal(normalizeHeadingKey('1.2 Einführung <sec:intro>'), 'einführung');
  assert.equal(normalizeHeadingKey('III. Forschungsüberblick'), 'forschungsüberblick');
  assert.equal(normalizeHeadingKey('Methodik & Ergebnisse'), 'methodik ergebnisse');
});

check('matches headings in order including repeated titles', () => {
  const pdf = [
    { key: normalizeHeadingKey('1 Einleitung'), page: 1 },
    { key: normalizeHeadingKey('1.1 Fazit'), page: 3 },
    { key: normalizeHeadingKey('2 Diskussion'), page: 5 },
    { key: normalizeHeadingKey('2.1 Fazit'), page: 8 },
  ];
  const pages = matchHeadingPages(
    ['Einleitung <sec:intro>', 'Fazit', 'Noch unkompiliert', 'Fazit'],
    pdf,
  );
  assert.deepEqual(pages, [1, 3, null, 8]);
});

console.log('\noutline & figure-table round-trip');

check('deserializes #outline(...) into native outline node and preserves source verbatim', () => {
  const src = '#outline(title: [Inhaltsverzeichnis], depth: 3, indent: auto)';
  const doc = deserializeTypst(src);
  assert.equal(doc.content?.length, 1);
  assert.equal(doc.content?.[0].type, 'outline');
  assert.equal(serializeTypst(doc), src);
});

check('unwraps #figure(table(...), caption: [...]) <label> into editable table and round-trips cleanly', () => {
  const src = [
    '#figure(',
    '  table(',
    '    columns: (auto, 1fr),',
    '    table.header([Methode], [Wert]),',
    '    [Baseline], [0.81],',
    '    [Vorschlag], [0.94],',
    '  ),',
    '  placement: auto,',
    '  caption: [Vergleich der Ergebnisse],',
    ') <tbl:vergleich>',
  ].join('\n');
  const doc = deserializeTypst(src);
  assert.equal(doc.content?.length, 1);
  const tbl = doc.content![0];
  assert.equal(tbl.type, 'table');
  assert.equal(tbl.attrs?.figureWrapped, true);
  assert.equal(tbl.attrs?.figureCaption, 'Vergleich der Ergebnisse');
  assert.equal(tbl.attrs?.figureLabel, 'tbl:vergleich');
  assert.equal(tbl.attrs?.figureParams, 'placement: auto');

  // Round-trip reaches immediate fixed point
  const out1 = serializeTypst(doc);
  const out2 = serializeTypst(deserializeTypst(out1));
  assert.equal(out1, out2);
  assert.match(out1, /<tbl:vergleich>$/);
  assert.match(out1, /placement: auto/);
  assert.match(out1, /caption: \[Vergleich der Ergebnisse\]/);

  // Export model still registers table label for @tbl:vergleich cross-references
  const model = buildExportModel(doc as any, out1);
  assert.deepEqual(model.labelMap.get('tbl:vergleich'), { kind: 'table', n: 1 });
});

check('keeps #figure(table(...)) verbatim when inner table uses table.cell or expression caption', () => {
  const withSpan = '#figure(\n  table(columns: 2, table.cell(colspan: 2)[Span], [A], [B]),\n  caption: [Test],\n)';
  const doc1 = deserializeTypst(withSpan);
  assert.equal(doc1.content?.[0].type, 'typstRawBlock');
  assert.equal(serializeTypst(doc1), withSpan);

  const withExprCap = '#figure(\n  table(columns: 2, [A], [B]),\n  caption: my-caption,\n)';
  const doc2 = deserializeTypst(withExprCap);
  assert.equal(doc2.content?.[0].type, 'typstRawBlock');
  assert.equal(serializeTypst(doc2), withExprCap);
});

console.log('\ncleanPastedHtml');

check('strips Word/Google Docs inline styles, comments, and bogus normal-weight <b> wrapper', () => {
  const gdocs = '<!--StartFragment--><b style="font-weight:normal;" id="docs-internal"><p style="font-family:Arial;color:#333"><span style="background:yellow">Hallo</span> <strong class="x">Welt</strong></p></b><!--EndFragment-->';
  const out = cleanPastedHtml(gdocs);
  assert.equal(out, '<p>Hallo <strong>Welt</strong></p>');
});

check('preserves semantic links and table spans while dropping javascript: hrefs and <style>', () => {
  const dirty = '<style>.a{color:red}</style><p><a href="https://example.com" style="color:blue">Link</a> <a href="javascript:alert(1)">Bad</a></p><table><tr><td colspan="2" bgcolor="#eee">Cell\u200B</td></tr></table>';
  const out = cleanPastedHtml(dirty);
  assert.equal(out, '<p><a href="https://example.com">Link</a> <a>Bad</a></p><table><tr><td colspan="2">Cell</td></tr></table>');
});

console.log(`\n${passed} passed`);
