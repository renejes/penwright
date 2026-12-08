import { Node } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { attachFieldPopup } from './fieldPopup';
import { parseMacroCall } from '../../shared/macroCall';
import { t } from '../../shared/i18n/store.svelte';

interface OutlineMeta {
  title: string | null;
  depth: number | null;
  customTarget: string | null;
}

function parseOutlineMeta(content: string): OutlineMeta {
  const parsed = parseMacroCall(content.trim());
  if (!parsed || parsed.name !== 'outline') {
    return { title: null, depth: null, customTarget: null };
  }
  let title: string | null = null;
  let depth: number | null = null;
  let customTarget: string | null = null;

  for (const arg of parsed.args) {
    if (arg.name === 'title') {
      if (arg.kind === 'content') {
        title = content.trim().slice(arg.innerStart, arg.innerEnd).trim();
      } else if (arg.kind === 'string') {
        title = content.trim().slice(arg.innerStart, arg.innerEnd).trim();
      } else if (arg.raw.trim() === 'none') {
        title = '';
      }
    } else if (arg.name === 'depth') {
      const n = parseInt(arg.raw.trim(), 10);
      if (!Number.isNaN(n) && n >= 1 && n <= 6) depth = n;
    } else if (arg.name === 'target') {
      const raw = arg.raw.trim();
      if (raw && raw !== 'heading') customTarget = raw;
    }
  }
  return { title, depth, customTarget };
}

/**
 * Block-level node for Typst `#outline(...)`.
 * Shows a calm, live table-of-contents preview derived from the open
 * document's headings (with click-to-jump) while preserving the exact
 * `#outline(...)` source verbatim on round-trip.
 */
export const TypstOutline = Node.create({
  name: 'outline',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      content: { default: '#outline()' },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-outline]',
        getAttrs(dom) {
          return {
            content: (dom as HTMLElement).getAttribute('data-content') ?? '#outline()',
          };
        },
      },
    ];
  },

  renderHTML({ node }) {
    return [
      'div',
      {
        'data-outline': '',
        'data-content': node.attrs.content,
        class: 'typst-outline',
      },
      'Table of Contents',
    ];
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      let current = node;

      const dom = document.createElement('div');
      dom.className = 'typst-outline';
      dom.contentEditable = 'false';

      const head = document.createElement('div');
      head.className = 'typst-outline-head';

      const titleEl = document.createElement('div');
      titleEl.className = 'typst-outline-title';
      head.appendChild(titleEl);

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'typst-outline-edit';
      editBtn.textContent = '⚙';
      editBtn.title = t().editorLib.outlineEditTooltip;
      head.appendChild(editBtn);

      dom.appendChild(head);

      const list = document.createElement('div');
      list.className = 'typst-outline-list';
      dom.appendChild(list);

      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.classList.add('typst-raw-done');
      doneBtn.textContent = t().editorLib.blockDone;
      doneBtn.title = t().editorLib.blockDoneTooltip;
      doneBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof getPos === 'function') {
          const pos = getPos();
          if (pos !== undefined) {
            const endPos = pos + current.nodeSize;
            const tr = editor.view.state.tr.insert(
              endPos,
              editor.view.state.schema.nodes.paragraph.create(),
            );
            tr.setSelection(TextSelection.near(tr.doc.resolve(endPos)));
            editor.view.dispatch(tr);
            editor.view.focus();
          }
        }
      });
      dom.appendChild(doneBtn);

      const popup = attachFieldPopup(editBtn, () => {
        const pos = typeof getPos === 'function' ? getPos() : undefined;
        const live = pos == null ? null : editor.state.doc.nodeAt(pos);
        const content = String(live?.attrs.content ?? current.attrs.content ?? '#outline()');
        return {
          title: t().editorLib.outlinePopupTitle,
          fields: [{
            key: 'content',
            label: t().editorLib.outlineCodeLabel,
            hint: t().editorLib.outlineCodeHint,
            rows: 2,
          }],
          read: () => content,
          write: (_key, value) => {
            const at = typeof getPos === 'function' ? getPos() : undefined;
            if (at == null) return;
            const liveNode = editor.state.doc.nodeAt(at);
            if (!liveNode) return;
            const next = value.trim() || '#outline()';
            editor.view.dispatch(
              editor.state.tr.setNodeMarkup(at, undefined, { ...liveNode.attrs, content: next }),
            );
          },
        };
      });

      const render = () => {
        const content = String(current.attrs.content ?? '#outline()');
        const meta = parseOutlineMeta(content);
        titleEl.textContent = meta.title !== null
          ? (meta.title || t().editorLib.outlineHeader)
          : t().editorLib.outlineHeader;

        list.replaceChildren();

        if (meta.customTarget) {
          const note = document.createElement('div');
          note.className = 'typst-outline-empty';
          note.textContent = meta.customTarget;
          list.appendChild(note);
          return;
        }

        const headings: { level: number; text: string; pos: number }[] = [];
        editor.state.doc.descendants((n, pos) => {
          if (n.type.name === 'heading') {
            const level = Number(n.attrs?.level ?? 1);
            if (meta.depth && level > meta.depth) return false;
            const text = n.textContent.replace(/\s*<[^<>\s]+>\s*$/, '').trim();
            if (text) headings.push({ level, text, pos });
            return false;
          }
          return true;
        });

        if (headings.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'typst-outline-empty';
          empty.textContent = t().editorLib.outlineFromChapters;
          list.appendChild(empty);
          return;
        }

        for (const h of headings) {
          const row = document.createElement('button');
          row.type = 'button';
          row.className = `typst-outline-entry typst-outline-lvl-${Math.min(6, Math.max(1, h.level))}`;
          row.textContent = h.text;
          row.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            try {
              const tr = editor.view.state.tr.setSelection(
                TextSelection.near(editor.view.state.doc.resolve(h.pos + 1)),
              );
              editor.view.dispatch(tr.scrollIntoView());
              editor.view.focus();
            } catch { /* ignore stale pos */ }
          });
          list.appendChild(row);
        }
      };

      render();
      editor.on('update', render);

      return {
        dom,
        stopEvent(event: Event) {
          return (event.target as HTMLElement)?.tagName === 'BUTTON';
        },
        ignoreMutation: () => true,
        update(updatedNode) {
          if (updatedNode.type.name !== 'outline') return false;
          current = updatedNode;
          render();
          return true;
        },
        destroy() {
          editor.off('update', render);
          popup.destroy();
        },
      };
    };
  },
});
