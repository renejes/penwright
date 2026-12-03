import { Node } from '@tiptap/core';
import { t } from '../../shared/i18n/store.svelte';

/**
 * A Typst comment that sits in the sentence, line or block.
 * The words stay visible and marked; the serializer writes the comment
 * back, so it does not become text in the PDF and does not box the paragraph.
 */
export const TypstComment = Node.create({
  name: 'typstComment',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      form: { default: 'line' },
      body: { default: '' },
    };
  },

  parseHTML() {
    return [{
      tag: 'span[data-typst-comment]',
      getAttrs(dom) {
        const el = dom as HTMLElement;
        return {
          form: el.getAttribute('data-comment-form') ?? 'line',
          body: el.getAttribute('data-comment-body') ?? '',
        };
      },
    }];
  },

  renderHTML({ node }) {
    return ['span', {
      'data-typst-comment': '',
      'data-comment-form': node.attrs.form,
      'data-comment-body': node.attrs.body,
      class: 'typst-inline-comment',
    }, String(node.attrs.body ?? '').trim() || '…'];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span');
      dom.className = 'typst-inline-comment';
      dom.contentEditable = 'false';
      const body = String(node.attrs.body ?? '');
      dom.textContent = body.trim() || '…';
      dom.title = t().editorLib.commentInline;
      return { dom, ignoreMutation: () => true };
    };
  },
});
