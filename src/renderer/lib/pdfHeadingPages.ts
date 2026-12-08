/**
 * Extracts ordered `{ key, page }` entries from the compiled PDF's outline
 * bookmarks using `pdfjs-dist`, so the editor can show subtle real Typst page
 * markers (`S. 4` / `p. 4`) beside headings even when the Preview pane is closed.
 */

import * as pdfjsLib from 'pdfjs-dist';
import { normalizeHeadingKey, type HeadingPageEntry } from '../../shared/headingPageMatch';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).href;

interface PdfOutlineItem {
  title: string;
  dest: string | unknown[] | null;
  items?: PdfOutlineItem[];
}

export async function extractPdfHeadingPages(pdfData: Uint8Array): Promise<HeadingPageEntry[]> {
  if (!pdfData || pdfData.byteLength === 0) return [];
  const loadingTask = pdfjsLib.getDocument({ data: pdfData.slice() });
  let pdf: Awaited<typeof loadingTask.promise> | null = null;
  try {
    pdf = await loadingTask.promise;
    const outline = (await pdf.getOutline()) as PdfOutlineItem[] | null;
    if (!outline || outline.length === 0) return [];

    const flat: PdfOutlineItem[] = [];
    const walk = (items: PdfOutlineItem[]) => {
      for (const it of items) {
        flat.push(it);
        if (it.items?.length) walk(it.items);
      }
    };
    walk(outline);

    const out: HeadingPageEntry[] = [];
    for (const item of flat) {
      const key = normalizeHeadingKey(item.title);
      if (!key || !item.dest) continue;
      try {
        let dest = item.dest;
        if (typeof dest === 'string') {
          dest = ((await pdf.getDestination(dest)) as unknown[] | null) ?? [];
        }
        if (!Array.isArray(dest) || dest.length === 0) continue;
        const pageIndex = await pdf.getPageIndex(
          dest[0] as Parameters<typeof pdf.getPageIndex>[0],
        );
        if (typeof pageIndex === 'number' && pageIndex >= 0) {
          out.push({ key, page: pageIndex + 1 });
        }
      } catch {
        /* skip unresolvable bookmark */
      }
    }
    return out;
  } catch {
    return [];
  } finally {
    if (pdf) {
      try { await pdf.destroy(); } catch { /* ignore */ }
    }
  }
}
