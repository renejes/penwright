/**
 * Anchored Link Popover (`Cmd+K` and Toolbar Link button).
 *
 * Replaces `window.prompt()` with a floating, viewport-clamped popover using
 * the same `attachFloating` + `closeOnOutside` anchor machinery as every other
 * editor popup (no full-screen backdrop sheet, scroll-safe, Esc/Enter friendly).
 */
import type { Editor } from '@tiptap/core';
import { t } from '../../shared/i18n/store.svelte';
import { attachFloating, closeOnOutside, type FloatingHandle } from './popupAnchor';

let activeCleanup: (() => void) | null = null;

export function closeLinkPopup(): void {
  activeCleanup?.();
  activeCleanup = null;
}

/**
 * Opens an anchored Link editor popover for the current selection or active
 * link mark. Works with both selected text and a collapsed cursor.
 */
export function openLinkPopup(editor: Editor, anchorEl?: HTMLElement | null): void {
  closeLinkPopup();
  if (editor.isDestroyed) return;

  const isEditingLink = editor.isActive('link');
  const existingHref = String(editor.getAttributes('link')?.href ?? '');

  // If cursor sits inside an existing link with collapsed selection, extend the
  // range to cover the whole link so both its URL and label are editable cleanly.
  if (isEditingLink && editor.state.selection.empty) {
    editor.chain().extendMarkRange('link').run();
  }
  const { from, to } = editor.state.selection;
  const initialText = from < to ? editor.state.doc.textBetween(from, to, ' ') : '';

  const popup = document.createElement('div');
  popup.className = 'pw-link-popup';
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', t().editorLib.linkPopupTitle);

  const title = document.createElement('div');
  title.className = 'pw-link-popup-title';
  title.textContent = isEditingLink ? t().editorLib.linkPopupEditTitle : t().editorLib.linkPopupTitle;
  popup.appendChild(title);

  const urlGroup = document.createElement('label');
  urlGroup.className = 'pw-link-field';
  const urlLbl = document.createElement('span');
  urlLbl.textContent = t().editorLib.linkUrlLabel;
  const urlInput = document.createElement('input');
  urlInput.type = 'url';
  urlInput.className = 'pw-link-input';
  urlInput.placeholder = 'https://example.com';
  urlInput.value = existingHref;
  urlInput.spellcheck = false;
  urlGroup.append(urlLbl, urlInput);
  popup.appendChild(urlGroup);

  const textGroup = document.createElement('label');
  textGroup.className = 'pw-link-field';
  const textLbl = document.createElement('span');
  textLbl.textContent = t().editorLib.linkTextLabel;
  const textInput = document.createElement('input');
  textInput.type = 'text';
  textInput.className = 'pw-link-input';
  textInput.placeholder = t().editorLib.linkTextPlaceholder;
  textInput.value = initialText;
  textGroup.append(textLbl, textInput);
  popup.appendChild(textGroup);

  const actions = document.createElement('div');
  actions.className = 'pw-link-actions';

  let floating: FloatingHandle | null = null;
  let stopOutside: (() => void) | null = null;

  const cleanup = (refocus = false) => {
    floating?.stop();
    stopOutside?.();
    popup.remove();
    if (activeCleanup === doClose) activeCleanup = null;
    if (refocus && !editor.isDestroyed) editor.commands.focus();
  };
  const doClose = () => cleanup(false);
  activeCleanup = doClose;

  const apply = () => {
    const rawUrl = urlInput.value.trim();
    const label = textInput.value.trim();
    if (!rawUrl) {
      editor.chain().focus().setTextSelection({ from, to }).extendMarkRange('link').unsetLink().run();
      cleanup(true);
      return;
    }
    // Prepend https:// for bare domain/host inputs like "example.com" while
    // preserving explicit schemes (https://, http://, mailto:, tel:, #anchor).
    const href = /^[a-z][a-z0-9+.-]*:|^#/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const displayText = label || href;
    const linkMark = editor.schema.marks.link?.create({ href });

    if (from === to) {
      const tr = editor.state.tr.insertText(displayText, from, to);
      if (linkMark) tr.addMark(from, from + displayText.length, linkMark);
      editor.view.dispatch(tr);
      editor.commands.setTextSelection(from + displayText.length);
    } else if (label && label !== initialText) {
      const tr = editor.state.tr.insertText(displayText, from, to);
      if (linkMark) tr.addMark(from, from + displayText.length, linkMark);
      editor.view.dispatch(tr);
      editor.commands.setTextSelection(from + displayText.length);
    } else {
      editor.chain().focus().setTextSelection({ from, to }).extendMarkRange('link').setLink({ href }).run();
    }
    cleanup(true);
  };

  if (isEditingLink) {
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'pw-link-btn pw-link-btn-danger';
    removeBtn.textContent = t().editorLib.linkRemove;
    removeBtn.addEventListener('click', () => {
      editor.chain().focus().setTextSelection({ from, to }).extendMarkRange('link').unsetLink().run();
      cleanup(true);
    });
    actions.appendChild(removeBtn);
  }

  const spacer = document.createElement('span');
  spacer.className = 'pw-link-spacer';
  actions.appendChild(spacer);

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'pw-link-btn';
  cancelBtn.textContent = t().common.cancel;
  cancelBtn.addEventListener('click', () => cleanup(true));

  const applyBtn = document.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className = 'pw-link-btn pw-link-btn-primary';
  applyBtn.textContent = t().editorLib.linkApply;
  applyBtn.addEventListener('click', apply);

  actions.append(cancelBtn, applyBtn);
  popup.appendChild(actions);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cleanup(true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      apply();
    }
  };
  urlInput.addEventListener('keydown', onKeyDown);
  textInput.addEventListener('keydown', onKeyDown);

  document.body.appendChild(popup);

  const getAnchorRect = (): DOMRect | null => {
    if (anchorEl && anchorEl.isConnected) return anchorEl.getBoundingClientRect();
    try {
      const a = editor.view.coordsAtPos(from);
      const b = editor.view.coordsAtPos(to);
      const left = Math.min(a.left, b.left);
      const right = Math.max(a.right, b.right, left + 2);
      const top = Math.min(a.top, b.top);
      const bottom = Math.max(a.bottom, b.bottom, top + 16);
      return new DOMRect(left, top, right - left, bottom - top);
    } catch {
      return null;
    }
  };

  floating = attachFloating(popup, getAnchorRect, { prefer: 'below', cap: true });
  stopOutside = closeOnOutside(() => [popup, anchorEl], () => cleanup(false));

  requestAnimationFrame(() => {
    urlInput.focus();
    urlInput.select();
  });
}
