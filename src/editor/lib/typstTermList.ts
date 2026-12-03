import { Node } from '@tiptap/core';

/**
 * Typst term list: `/ term: definition`.
 * The term is bold beside its definition. The colon is part of the syntax,
 * not of the term text, and the serializer writes it back.
 */
export const TermList = Node.create({
  name: 'termList',
  group: 'block',
  content: 'termItem+',

  parseHTML() {
    return [{ tag: 'dl[data-term-list]' }];
  },

  renderHTML() {
    return ['dl', { 'data-term-list': '', class: 'pw-term-list' }, 0];
  },
});

export const TermItem = Node.create({
  name: 'termItem',
  content: 'termTerm termDescription',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-term-item]' }];
  },

  renderHTML() {
    return ['div', { 'data-term-item': '', class: 'pw-term-item' }, 0];
  },
});

export const TermTerm = Node.create({
  name: 'termTerm',
  content: 'inline*',

  parseHTML() {
    return [{ tag: 'span[data-term-term]' }];
  },

  renderHTML() {
    return ['span', { 'data-term-term': '', class: 'pw-term-term' }, 0];
  },
});

export const TermDescription = Node.create({
  name: 'termDescription',
  content: 'inline*',

  parseHTML() {
    return [{ tag: 'span[data-term-desc]' }];
  },

  renderHTML() {
    return ['span', { 'data-term-desc': '', class: 'pw-term-desc' }, 0];
  },
});
