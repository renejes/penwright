/**
 * DOCX export feature & corpus test.
 *
 * 1. Verifies the Word-native features added to `docxSerializer`:
 *    - Running headers & footers from `style.layout.pageHeader` / `pageFooter`
 *      (`STYLEREF` field, right tab stop for `#h(1fr)`, page number field).
 *    - Native Word margin comments (`word/comments.xml` + range markers).
 *    - Clickable internal cross-references (`w:bookmarkStart` + `w:hyperlink w:anchor=...`).
 *    - Proportional table column widths (`columns: (1fr, 3fr)`) & table palette tokens.
 * 2. Exports EVERY shipped preset under `resources/presets/` to `.docx` and
 *    verifies each produces a valid OOXML package with non-empty `word/document.xml`.
 *
 * Run: npx tsx scripts/docx-corpus-test.mts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

import { deserializeTypst } from '../src/editor/lib/deserializer.ts';
import { serializeDocx } from '../src/shared/docxSerializer.ts';
import { resolveIncludes } from '../src/shared/mergeDocument.ts';
import { DEFAULT_PROJECT_STYLE, sanitizeProjectStyle } from '../src/shared/styleTypes.ts';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) { pass++; console.log('  ✓', name); }
  else { fail++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra) : ''); }
}

const main = async () => {
  // ─── 1. Feature verification (OOXML structure) ─────────────────────────
  console.log('\n── DOCX features: headers, footers, comments, clickable refs, column widths ──');
  {
    const src = [
      '#set text(lang: "de")',
      '#set heading(numbering: "1.1")',
      '',
      '= Methode <sec:methode>',
      '',
      'Wie in @sec:methode und @tbl:ergebnisse gezeigt, ist der Ansatz tragfähig.',
      '',
      '#figure(',
      '  table(',
      '    columns: (1fr, 3fr),',
      '    table.header([Spalte A], [Spalte B]),',
      '    [Kurz], [Langer Inhalt in der breiteren Spalte],',
      '  ),',
      '  caption: [Übersicht der Ergebnisse],',
      ') <tbl:ergebnisse>',
    ].join('\n');

    const style = sanitizeProjectStyle({
      ...DEFAULT_PROJECT_STYLE,
      colors: { ...DEFAULT_PROJECT_STYLE.colors, primary: '#1d4ed8', background: '#ffffff' },
      layout: {
        ...DEFAULT_PROJECT_STYLE.layout,
        pageHeader: '{chapter} #h(1fr) Hausarbeit',
        pageFooter: 'Seite #counter(page).display()',
      },
      headings: { ...DEFAULT_PROJECT_STYLE.headings, numbering: '1.1' },
      elements: {
        ...DEFAULT_PROJECT_STYLE.elements,
        table: {
          ...DEFAULT_PROJECT_STYLE.elements.table,
          headerBackground: 'primary',
          headerTextColor: 'background',
          alternateRowFill: true,
        },
      },
    });

    const doc = deserializeTypst(src);
    const buf = await serializeDocx(doc as any, REPO, src, style, {
      comments: [
        {
          id: 'c1',
          anchor: 'Ansatz tragfähig',
          author: 'Prof. Beispiel',
          date: '2026-12-10T10:00:00.000Z',
          body: 'Bitte noch eine Quelle ergänzen.',
          resolved: false,
        },
        {
          id: 'c2',
          anchor: 'Ansatz',
          author: 'Ignoriert',
          body: 'Erledigter Kommentar',
          resolved: true,
        },
      ],
    });

    const zip = await JSZip.loadAsync(buf);
    const docXml = await zip.file('word/document.xml')?.async('string') ?? '';
    const stylesXml = await zip.file('word/styles.xml')?.async('string') ?? '';
    const commentsXml = await zip.file('word/comments.xml')?.async('string') ?? '';
    const headerFiles = Object.keys(zip.files).filter((f) => /^word\/header\d+\.xml$/.test(f));
    const footerFiles = Object.keys(zip.files).filter((f) => /^word\/footer\d+\.xml$/.test(f));
    const headerXml = headerFiles.length ? (await zip.file(headerFiles[0])!.async('string')) : '';
    const footerXml = footerFiles.length ? (await zip.file(footerFiles[0])!.async('string')) : '';

    // Running header & footer
    check('header XML generated from style.layout.pageHeader', headerFiles.length > 0);
    check('header uses live STYLEREF "Heading 1" field for {chapter}', headerXml.includes('STYLEREF') && headerXml.includes('Heading 1'));
    check('header includes right tab stop for #h(1fr) and static label', headerXml.includes('w:val="right"') && headerXml.includes('Hausarbeit'));
    check('footer XML generated from style.layout.pageFooter', footerFiles.length > 0 && footerXml.includes('Seite') && footerXml.includes('PAGE'));

    // Native Word comments
    check('word/comments.xml created for unresolved comment', commentsXml.includes('Bitte noch eine Quelle ergänzen.') && commentsXml.includes('Prof. Beispiel'));
    check('resolved comment omitted from word/comments.xml', !commentsXml.includes('Erledigter Kommentar'));
    check('document.xml wraps anchor with commentRangeStart/End/Reference',
      docXml.includes('w:commentRangeStart') && docXml.includes('w:commentRangeEnd') && docXml.includes('w:commentReference'));

    // Clickable internal cross-references
    check('heading emits reference bookmark pw_ref_sec_methode', docXml.includes('w:name="pw_ref_sec_methode"'));
    check('table caption emits reference bookmark pw_ref_tbl_ergebnisse', docXml.includes('w:name="pw_ref_tbl_ergebnisse"'));
    check('cross-references emit clickable w:hyperlink anchors',
      docXml.includes('w:anchor="pw_ref_sec_methode"') && docXml.includes('w:anchor="pw_ref_tbl_ergebnisse"'));

    // Table column widths & palette tokens
    const gridCols = [...docXml.matchAll(/<w:gridCol w:w="(\d+)"/g)].map((m) => Number(m[1]));
    check('table columns: (1fr, 3fr) produce ~1:3 gridCol widths',
      gridCols.length >= 2 && gridCols[1] > gridCols[0] * 2.5 && gridCols[1] < gridCols[0] * 3.5,
      gridCols);
    check('table header shading uses style.colors.primary (1D4ED8)', /w:fill="1D4ED8"/i.test(docXml));
    check('TableHeader style uses headerTextColor (FFFFFF)', /TableHeader[\s\S]{0,400}w:val="FFFFFF"/i.test(stylesXml));
  }

  // ─── 2. Preset corpus sweep (all 11 curated presets) ───────────────────
  console.log('\n── DOCX corpus: all shipped presets ──');
  const presetsDir = path.join(REPO, 'resources', 'presets');
  const dirs = fs.readdirSync(presetsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_'))
    .map((d) => d.name)
    .sort();

  let exported = 0;
  for (const name of dirs) {
    const dir = path.join(presetsDir, name);
    const manifestPath = path.join(dir, 'preset.json');
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    const rootFile = path.join(dir, manifest.root || 'main.typ');
    if (!fs.existsSync(rootFile)) continue;

    let style = null;
    const stylePath = path.join(dir, '.penwright', 'style.json');
    if (fs.existsSync(stylePath)) {
      style = sanitizeProjectStyle(JSON.parse(fs.readFileSync(stylePath, 'utf-8')));
    }

    let ok = true;
    let detail = '';
    try {
      const merged = resolveIncludes(rootFile);
      const doc = deserializeTypst(merged);
      const buf = await serializeDocx(doc as any, dir, merged, style);
      const zip = await JSZip.loadAsync(buf);
      const docXml = await zip.file('word/document.xml')?.async('string') ?? '';
      if (buf.length < 1500 || !docXml.includes('<w:body>')) {
        ok = false;
        detail = `unexpected docx size=${buf.length}`;
      }
    } catch (err) {
      ok = false;
      detail = err instanceof Error ? err.message : String(err);
    }
    exported++;
    check(`preset ${name} exports to valid DOCX`, ok, detail || undefined);
  }
  check('exported all 11 presets', exported === 11, { exported });

  console.log(`\n──────────\n${pass} passed, ${fail} failed\n`);
  process.exit(fail > 0 ? 1 : 0);
};

main();
