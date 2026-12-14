/**
 * Search Highlight Decorations.
 *
 * Find & Replace renders its match highlights as ProseMirror Decorations
 * (ephemeral, render-only) instead of wrapping the live nodeview DOM in
 * `<mark>` elements. Mutating the contentDOM corrupts ProseMirror's view —
 * and the old "commit via `setContent(view.dom.innerHTML)`" step destroyed
 * every custom Typst node (nodeviews render without the `data-*` attributes
 * their parseHTML rules need, so math/citations/footnotes/references/images/
 * tables/magazine nodes all degraded to plain text on a single Replace).
 * Replacements are real transactions on the document model instead
 * (see SearchReplace.svelte), which also keeps them undoable.
 *
 * Same plugin pattern as commentDecorations.ts: state is pumped in via a
 * plugin-meta transaction; on `docChanged` the decoration set is remapped.
 */

import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';

export interface SearchMatch {
  from: number;
  to: number;
}

export interface SearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
}

interface SetSearchMeta {
  matches: SearchMatch[];
  /** 0-based index into `matches` that gets the `search-current` class; -1 = none. */
  current: number;
}

const searchKey = new PluginKey<DecorationSet>('penwrightSearch');

const WORD_CHAR_RE = /[\p{L}\p{N}_]/u;

/**
 * Finds all matches of `term` across ProseMirror textblocks (paragraphs,
 * headings, list items, table cells) — including phrases that span inline
 * marks like bold, italic, highlight, or links. Inline atom nodes (footnotes,
 * citations, references, hard breaks) insert a `\uFFFC` barrier so matches
 * never cross an atom, and `typstRawBlock` content lives in attrs so raw code
 * is naturally excluded.
 */
export function findSearchMatches(
  editor: Editor,
  term: string,
  opts: SearchOptions = {},
): SearchMatch[] {
  const matches: SearchMatch[] = [];
  if (!term) return matches;
  const caseSensitive = !!opts.caseSensitive;
  const wholeWord = !!opts.wholeWord;
  const needle = caseSensitive ? term : term.toLowerCase();

  editor.state.doc.descendants((node: PMNode, pos: number) => {
    if (node.type.name === 'typstRawBlock') return false;
    if (!node.isTextblock) return true;

    // Build a flat string + exact ProseMirror position map for this textblock.
    let blockText = '';
    const posMap: number[] = [];
    node.forEach((child: PMNode, offset: number) => {
      const childStart = pos + 1 + offset;
      if (child.isText && child.text) {
        for (let i = 0; i < child.text.length; i++) {
          blockText += child.text[i];
          posMap.push(childStart + i);
        }
      } else {
        // Inline atom (citation, footnote, reference, hardBreak) — barrier.
        blockText += '\uFFFC';
        posMap.push(childStart);
      }
    });

    if (!blockText) return false;

    let hay = caseSensitive ? blockText : blockText.toLowerCase();
    let localNeedle = needle;
    // Unicode edge: toLowerCase() can change length ('İ' → 'i̇'), which would
    // desync posMap offsets — fall back to exact matching for that block.
    if (hay.length !== blockText.length) {
      hay = blockText;
      localNeedle = term;
    }

    let idx = hay.indexOf(localNeedle);
    while (idx !== -1) {
      const endIdx = idx + localNeedle.length;
      let boundaryOk = true;
      if (wholeWord) {
        const before = idx > 0 ? blockText[idx - 1] : '';
        const after = endIdx < blockText.length ? blockText[endIdx] : '';
        if ((before && WORD_CHAR_RE.test(before)) || (after && WORD_CHAR_RE.test(after))) {
          boundaryOk = false;
        }
      }
      if (boundaryOk) {
        const from = posMap[idx];
        const to = posMap[endIdx - 1] + 1;
        matches.push({ from, to });
        idx = hay.indexOf(localNeedle, endIdx);
      } else {
        idx = hay.indexOf(localNeedle, idx + 1);
      }
    }
    return false;
  });

  return matches;
}

export function setSearchHighlights(editor: Editor | null, matches: SearchMatch[], current: number): void {
  if (!editor || editor.isDestroyed) return;
  const tr = editor.view.state.tr.setMeta(searchKey, { matches, current } satisfies SetSearchMeta);
  editor.view.dispatch(tr);
}

export function clearSearchHighlights(editor: Editor | null): void {
  setSearchHighlights(editor, [], -1);
}

function buildDecorations(doc: PMNode, meta: SetSearchMeta): DecorationSet {
  if (meta.matches.length === 0) return DecorationSet.empty;
  const decorations = meta.matches.map((m, i) =>
    Decoration.inline(m.from, m.to, {
      class: i === meta.current ? 'search-highlight search-current' : 'search-highlight',
    }),
  );
  return DecorationSet.create(doc, decorations);
}

export const SearchDecorations = Extension.create({
  name: 'searchDecorations',
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: searchKey,
        state: {
          init() {
            return DecorationSet.empty;
          },
          apply(tr, oldDeco, _oldState, newState) {
            const meta = tr.getMeta(searchKey) as SetSearchMeta | undefined;
            if (meta) return buildDecorations(newState.doc, meta);
            if (tr.docChanged) return oldDeco.map(tr.mapping, newState.doc);
            return oldDeco;
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
