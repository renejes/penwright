/**
 * Page-Number Margin Markers (Decoration-only).
 *
 * Attaches real Typst PDF page numbers (`S. 4` / `p. 4`) as a `data-page-marker`
 * attribute on matched heading nodes via ProseMirror `Decoration.node`. Never
 * modifies the document or injects extra DOM nodes — purely visual, zero impact
 * on serialization, cursor navigation, or undo history.
 */

import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { matchHeadingPages, type HeadingPageEntry } from '../../shared/headingPageMatch';

interface SetPageMarkersMeta {
  entries: HeadingPageEntry[];
  prefix: string;
}

const pageMarkersKey = new PluginKey<DecorationSet>('penwrightPageMarkers');

let currentEntries: HeadingPageEntry[] = [];
let currentPrefix = 'S.';

export function setHeadingPageMarkers(
  editor: Editor | null,
  entries: HeadingPageEntry[],
  prefix: string,
): void {
  const unchanged =
    entries.length === currentEntries.length
    && prefix === currentPrefix
    && entries.every((e, i) => e.key === currentEntries[i].key && e.page === currentEntries[i].page);
  currentEntries = entries;
  currentPrefix = prefix;
  if (!editor || unchanged) return;
  const tr = editor.view.state.tr.setMeta(pageMarkersKey, {
    entries,
    prefix,
  } satisfies SetPageMarkersMeta);
  editor.view.dispatch(tr);
}

function buildDecorations(
  doc: PMNode,
  entries: readonly HeadingPageEntry[],
  prefix: string,
): DecorationSet {
  if (entries.length === 0) return DecorationSet.empty;

  const headings: { pos: number; size: number; title: string }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      headings.push({ pos, size: node.nodeSize, title: node.textContent });
      return false;
    }
    return true;
  });

  if (headings.length === 0) return DecorationSet.empty;

  const pages = matchHeadingPages(
    headings.map((h) => h.title),
    entries,
  );

  const decorations: Decoration[] = [];
  for (let i = 0; i < headings.length; i++) {
    const page = pages[i];
    if (page == null) continue;
    const h = headings[i];
    decorations.push(
      Decoration.node(h.pos, h.pos + h.size, {
        class: 'pw-has-page-marker',
        'data-page-marker': `${prefix} ${page}`,
      }),
    );
  }

  return decorations.length > 0 ? DecorationSet.create(doc, decorations) : DecorationSet.empty;
}

export const PageMarkers = Extension.create({
  name: 'pageMarkers',
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: pageMarkersKey,
        state: {
          init(_, state) {
            return buildDecorations(state.doc, currentEntries, currentPrefix);
          },
          apply(tr, set, _oldState, newState) {
            const meta = tr.getMeta(pageMarkersKey) as SetPageMarkersMeta | undefined;
            if (meta) {
              return buildDecorations(newState.doc, meta.entries, meta.prefix);
            }
            if (tr.docChanged) {
              return buildDecorations(newState.doc, currentEntries, currentPrefix);
            }
            return set;
          },
        },
        props: {
          decorations(state) {
            return pageMarkersKey.getState(state) ?? DecorationSet.empty;
          },
        },
      }),
    ];
  },
});
