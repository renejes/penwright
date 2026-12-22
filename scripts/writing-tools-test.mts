/**
 * Unit tests for the 5 core writing enhancements:
 *   1. Project-wide outline & total word count (`shared/projectOverview.ts`)
 *   2. Bibliography citation usage counts (`shared/citationUsage.ts`)
 *   3. Pre-export preflight checks (`shared/exportPreflight.ts`)
 *   4. Table column align/width/booktabs helpers (`shared/tableParams.ts`) &
 *      figure-wrapped image round-trip (`deserializer.ts` + `serializer.ts`)
 *   5. Bundled font face custom URL resolver for iPad Styled view (`shared/editorStyle.ts`)
 */
import assert from 'node:assert/strict';
import { buildProjectOverview, countTypstWords, extractTypstHeadings } from '../src/shared/projectOverview.ts';
import { countCitationUsage, extractReferencedKeys } from '../src/shared/citationUsage.ts';
import { runExportPreflight } from '../src/shared/exportPreflight.ts';
import {
  getTableColumnMeta,
  setTableBooktabs,
  setTableColumnAlign,
  setTableColumnWidth,
} from '../src/shared/tableParams.ts';
import { buildBundledFontFaces } from '../src/shared/editorStyle.ts';
import { deserializeTypst } from '../src/editor/lib/deserializer.ts';
import { serializeTypst } from '../src/editor/lib/serializer.ts';

let passed = 0;
function test(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('\n── 1. Project-wide outline & total word count ──');
test('extractTypstHeadings skips comments and code fences and strips labels', () => {
  const src = [
    '// = Commented heading',
    '```typst',
    '= Code fence heading',
    '```',
    '= Einleitung <sec:intro>',
    '== Forschungsfrage',
    'Normaler Text.',
  ].join('\n');
  const h = extractTypstHeadings(src);
  assert.equal(h.length, 2);
  assert.equal(h[0].level, 1);
  assert.equal(h[0].title, 'Einleitung');
  assert.equal(h[1].level, 2);
  assert.equal(h[1].title, 'Forschungsfrage');
});

test('buildProjectOverview resolves #include graph, counts total words, and applies live override', () => {
  const disk = new Map<string, string>([
    ['main.typ', '#import "style.typ": *\n#show: apply-style\n\n#include "chapters/01.typ"\n#include "chapters/02.typ"\n'],
    ['chapters/01.typ', '= Erstes Kapitel\n\nEins zwei drei vier.\n'],
    ['chapters/02.typ', '= Zweites Kapitel\n\n== Unterabschnitt\n\nFünf sechs sieben.\n'],
  ]);
  const ov = buildProjectOverview(
    'main.typ',
    (rel) => disk.get(rel) ?? null,
    { openRel: 'chapters/01.typ', openContent: '= Erstes Kapitel\n\nEins zwei drei vier fünf sechs.\n' },
  );
  assert.equal(ov.multiChapter, true);
  assert.equal(ov.chapters.length, 2);
  assert.equal(ov.chapters[0].title, 'Erstes Kapitel');
  assert.equal(ov.chapters[1].title, 'Zweites Kapitel');
  assert.equal(ov.headings.length, 3);
  assert.equal(ov.chapters[0].words, countTypstWords('= Erstes Kapitel\n\nEins zwei drei vier fünf sechs.\n').words);
  assert.equal(ov.totalWords, ov.chapters[0].words + ov.chapters[1].words);
});

console.log('\n── 2. Citation usage counting ──');
test('extractReferencedKeys handles @key, @key[S. 12], #cite(<key>) and ignores emails/comments/code', () => {
  const src = [
    'Laut @Mueller2024[S. 12] und #cite(<Schmidt2023>, form: "prose") gilt dies.',
    'Kontakt: autor@example.com // @KommentarKey',
    '`@CodeKey` und nochmals @Mueller2024.',
  ].join('\n');
  const hits = extractReferencedKeys(src).map((h) => h.key);
  assert.deepEqual(hits, ['Mueller2024', 'Schmidt2023', 'Mueller2024']);

  const counts = countCitationUsage(new Map([['a.typ', src]]));
  assert.equal(counts.Mueller2024, 2);
  assert.equal(counts.Schmidt2023, 1);
  assert.equal(counts.KommentarKey, undefined);
  assert.equal(counts.CodeKey, undefined);
});

console.log('\n── 3. Export Preflight ──');
test('runExportPreflight flags missing refs, missing images, and unresolved scoped comments', () => {
  const files = new Map<string, string>([
    ['chapters/01.typ', [
      '= Methode <sec:methode>',
      'Siehe @sec:methode, @ValidBib und @BrokenRef.',
      '#image("../assets/ok.png")',
      '#image("../assets/missing.png")',
    ].join('\n')],
  ]);
  const res = runExportPreflight({
    files,
    bibKeys: new Set(['ValidBib']),
    definedLabels: new Set(),
    fileExists: (rel) => rel === 'assets/ok.png',
    comments: [
      { file: 'chapters/01.typ', anchor: 'Methode', body: 'Noch prüfen', resolved: false },
      { file: 'chapters/01.typ', anchor: 'Erledigt', body: 'Fertig', resolved: true },
      { file: 'chapters/02.typ', anchor: 'Anderes Kapitel', body: 'Nicht im Scope', resolved: false },
    ],
  });
  assert.equal(res.summary.missingRefs, 1);
  assert.equal(res.summary.missingImages, 1);
  assert.equal(res.summary.openComments, 1);
  assert.equal(res.issues.find((i) => i.kind === 'missing-ref')?.target, '@BrokenRef');
  assert.equal(res.issues.find((i) => i.kind === 'missing-image')?.target, '../assets/missing.png');
  assert.equal(res.issues.find((i) => i.kind === 'open-comment')?.relPath, 'chapters/01.typ');
});

console.log('\n── 4. Table column helpers & Image figure round-trip ──');
test('setTableColumnAlign, setTableColumnWidth and setTableBooktabs preserve existing params', () => {
  let p = 'columns: 3, inset: 6pt';
  p = setTableColumnAlign(p, 1, 3, 'right');
  assert.ok(p.includes('align: (left, right, left)'), p);
  assert.ok(p.includes('inset: 6pt'), p);

  p = setTableColumnWidth(p, 0, 3, '2fr');
  assert.ok(p.includes('columns: (2fr, auto, auto)'), p);

  p = setTableBooktabs(p, 3, true);
  let meta = getTableColumnMeta(p, 3);
  assert.equal(meta.booktabs, true);
  assert.deepEqual(meta.aligns, ['left', 'right', 'left']);
  assert.deepEqual(meta.widths, ['2fr', 'auto', 'auto']);

  p = setTableBooktabs(p, 3, false);
  meta = getTableColumnMeta(p, 3);
  assert.equal(meta.booktabs, false);
  assert.ok(p.includes('inset: 6pt'), p);
});

test('simple #figure(image(...), caption: [...]) <label> round-trips as editable image node', () => {
  const src = '#figure(image("assets/chart.png", width: 80%), caption: [Messwerte]) <fig:chart>';
  const doc = deserializeTypst(src);
  assert.equal(doc.content?.length, 1);
  assert.equal(doc.content?.[0].type, 'image');
  assert.equal(doc.content?.[0].attrs?.src, 'assets/chart.png');
  assert.equal(doc.content?.[0].attrs?.width, '80%');
  assert.equal(doc.content?.[0].attrs?.caption, 'Messwerte');
  assert.equal(doc.content?.[0].attrs?.label, 'fig:chart');
  assert.equal(serializeTypst(doc), src);
});

test('complex #figure(image(...), placement: top, ...) stays verbatim raw block', () => {
  const src = '#figure(image("assets/hero.png"), caption: [Titel], placement: top) <fig:hero>';
  const doc = deserializeTypst(src);
  assert.equal(doc.content?.[0].type, 'typstRawBlock');
  assert.equal(serializeTypst(doc), src);
});

console.log('\n── 5. Bundled font faces custom resolver (iPad Styled Sheet) ──');
test('buildBundledFontFaces supports custom data-URL resolver', () => {
  const css = buildBundledFontFaces(
    [{ family: 'Inter', slug: 'inter', files: ['Inter[wght].ttf'] }],
    (slug, file) => `data:font/ttf;base64,TEST_${slug}_${file}`,
  );
  assert.ok(css.includes('font-family: "Inter"'));
  assert.ok(css.includes('data:font/ttf;base64,TEST_inter_Inter[wght].ttf'));
  assert.ok(css.includes('font-weight: 100 900'));
});

console.log(`\n${passed} passed\n`);
