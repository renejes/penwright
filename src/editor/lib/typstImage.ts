import { Node } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { t } from '../../shared/i18n/store.svelte';
import { isIpadHost } from '../../shared/hostKind';
import { attachFloating, closeOnOutside, type FloatingHandle } from './popupAnchor';

/**
 * Document base URI for resolving relative image paths in the webview.
 * Set once when the extension sends the documentBaseUri message.
 */
let documentBaseUri = '';

export function setDocumentBaseUri(uri: string) {
  documentBaseUri = uri;
  refreshAllImages();
}

function refreshAllImages() {
  document.querySelectorAll('.typst-image-block img').forEach((img) => {
    const el = img as HTMLImageElement;
    const rawSrc = el.closest('.typst-image-block')?.querySelector('.typst-image-path')?.textContent || '';
    if (rawSrc && documentBaseUri) applyImageSrc(el, rawSrc);
  });
}

function applyImageSrc(img: HTMLImageElement, src: string): void {
  if (!isIpadHost()) {
    img.src = resolveImageSrc(src);
    return;
  }
  const reader = window.__penwrightIpad?.readImage;
  if (!reader) return;
  void reader(src, documentBaseUri).then((url) => {
    if (url) img.src = url;
  });
}

/**
 * Resolves a relative image path to a full webview URI.
 * Absolute URLs (http/https/data) are returned as-is.
 */
export function resolveImageSrc(src: string): string {
  if (!src) return '';
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
    return src;
  }
  if (documentBaseUri) {
    const fullPath = `${documentBaseUri}/${src}`;
    if (typeof window !== 'undefined' && (window as unknown as { electronAPI?: unknown }).electronAPI) {
      return `penwright-asset://${encodeURIComponent(fullPath)}`;
    }
    return fullPath;
  }
  return src;
}

/**
 * Tracks the currently open image popover so we can close it cleanly when
 * another image is clicked or the user clicks outside.
 */
let activeImageDialog: { anchor: HTMLElement; close: () => void } | null = null;

function parsePercentWidth(width: string | null | undefined): number {
  const m = String(width ?? '').trim().match(/^(\d+(?:\.\d+)?)%$/);
  if (!m) return 100;
  return Math.max(15, Math.min(100, Math.round(Number(m[1]))));
}

function showImageDialog(
  dom: HTMLElement,
  img: HTMLImageElement,
  node: { attrs: Record<string, any>; type: { name: string } },
  getPos: (() => number | undefined) | boolean,
  editor: any,
) {
  if (activeImageDialog) {
    const same = activeImageDialog.anchor === dom;
    activeImageDialog.close();
    activeImageDialog = null;
    if (same) return;
  }

  const dialog = document.createElement('div');
  dialog.classList.add('typst-image-dialog');

  function applyAttrs(newAttrs: Record<string, any>) {
    const pos = typeof getPos === 'function' ? getPos() : null;
    if (pos == null) return;
    const { tr } = editor.view.state;
    const currentNode = tr.doc.nodeAt(pos);
    if (!currentNode) return;
    tr.setNodeMarkup(pos, undefined, { ...currentNode.attrs, ...newAttrs });
    editor.view.dispatch(tr);
  }

  // --- Width presets row ---
  const widthPresetsRow = document.createElement('div');
  widthPresetsRow.classList.add('typst-image-dialog-row');

  const widthLabel = document.createElement('span');
  widthLabel.classList.add('typst-image-dialog-label');
  widthLabel.textContent = t().editorLib.imageWidthLabel;
  widthPresetsRow.appendChild(widthLabel);

  const presetsWrap = document.createElement('div');
  presetsWrap.classList.add('typst-image-dialog-presets');

  const presets = ['25%', '50%', '75%', '100%'];
  const currentWidth = node.attrs.width || '';

  const syncPresetHighlight = (val: string) => {
    presetsWrap.querySelectorAll('.typst-image-dialog-preset').forEach((b) => {
      b.classList.toggle('active', b.textContent === val);
    });
  };

  for (const preset of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.classList.add('typst-image-dialog-preset');
    if (currentWidth === preset) btn.classList.add('active');
    btn.textContent = preset;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      applyAttrs({ width: preset });
      syncPresetHighlight(preset);
      customInput.value = preset;
      slider.value = String(parsePercentWidth(preset));
    });
    presetsWrap.appendChild(btn);
  }

  widthPresetsRow.appendChild(presetsWrap);
  dialog.appendChild(widthPresetsRow);

  // --- Width slider + custom width input row ---
  const customRow = document.createElement('div');
  customRow.classList.add('typst-image-dialog-row');

  const customLabel = document.createElement('span');
  customLabel.classList.add('typst-image-dialog-label');
  customLabel.textContent = t().editorLib.imageCustomLabel;
  customRow.appendChild(customLabel);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '15';
  slider.max = '100';
  slider.step = '5';
  slider.value = String(parsePercentWidth(currentWidth));
  slider.classList.add('typst-image-dialog-slider');
  slider.addEventListener('input', () => {
    const val = `${slider.value}%`;
    customInput.value = val;
    syncPresetHighlight(val);
    applyAttrs({ width: val });
  });
  customRow.appendChild(slider);

  const customInput = document.createElement('input');
  customInput.classList.add('typst-image-dialog-input');
  customInput.style.maxWidth = '88px';
  customInput.type = 'text';
  customInput.placeholder = t().editorLib.imageCustomPlaceholder;
  customInput.value = currentWidth;
  const commitWidth = () => {
    const val = customInput.value.trim();
    applyAttrs({ width: val || null });
    syncPresetHighlight(val);
    if (/^\d+%$/.test(val)) slider.value = String(parsePercentWidth(val));
  };
  customInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') commitWidth();
    else if (e.key === 'Escape') closeDialog();
  });
  customInput.addEventListener('change', commitWidth);
  customRow.appendChild(customInput);
  dialog.appendChild(customRow);

  // --- Alignment row ---
  const alignRow = document.createElement('div');
  alignRow.classList.add('typst-image-dialog-row');

  const alignLabel = document.createElement('span');
  alignLabel.classList.add('typst-image-dialog-label');
  alignLabel.textContent = t().editorLib.imageAlignLabel;
  alignRow.appendChild(alignLabel);

  const alignPresetsWrap = document.createElement('div');
  alignPresetsWrap.classList.add('typst-image-dialog-presets');

  const alignOptions: { label: string; value: string }[] = [
    { label: t().editorLib.imageAlignLeft, value: '' },
    { label: t().editorLib.imageAlignCenter, value: 'center' },
    { label: t().editorLib.imageAlignRight, value: 'right' },
  ];
  const currentAlign = node.attrs.align || '';

  for (const opt of alignOptions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.classList.add('typst-image-dialog-preset');
    if (currentAlign === opt.value) btn.classList.add('active');
    btn.textContent = opt.label;
    btn.title = t().editorLib.imageAlignTooltip.replace('{label}', opt.label);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      applyAttrs({ align: opt.value || null });
      alignPresetsWrap.querySelectorAll('.typst-image-dialog-preset').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
    alignPresetsWrap.appendChild(btn);
  }

  alignRow.appendChild(alignPresetsWrap);
  dialog.appendChild(alignRow);

  // --- Figure caption row ---
  const captionRow = document.createElement('div');
  captionRow.classList.add('typst-image-dialog-row');

  const captionLabel = document.createElement('span');
  captionLabel.classList.add('typst-image-dialog-label');
  captionLabel.textContent = t().editorLib.imageCaptionLabel;
  captionRow.appendChild(captionLabel);

  const captionInput = document.createElement('input');
  captionInput.classList.add('typst-image-dialog-input');
  captionInput.type = 'text';
  captionInput.placeholder = t().editorLib.imageCaptionPlaceholder;
  captionInput.value = node.attrs.caption || '';
  const commitCaption = () => {
    applyAttrs({ caption: captionInput.value.trim() || null });
  };
  captionInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') commitCaption();
    else if (e.key === 'Escape') closeDialog();
  });
  captionInput.addEventListener('change', commitCaption);
  captionRow.appendChild(captionInput);
  dialog.appendChild(captionRow);

  // --- Figure <label> row ---
  const labelRow = document.createElement('div');
  labelRow.classList.add('typst-image-dialog-row');

  const labelEl = document.createElement('span');
  labelEl.classList.add('typst-image-dialog-label');
  labelEl.textContent = t().editorLib.imageLabelLabel;
  labelRow.appendChild(labelEl);

  const labelInput = document.createElement('input');
  labelInput.classList.add('typst-image-dialog-input');
  labelInput.type = 'text';
  labelInput.placeholder = t().editorLib.imageLabelPlaceholder;
  labelInput.value = node.attrs.label || '';
  const commitLabel = () => {
    const clean = labelInput.value.trim().replace(/^<|>$/g, '');
    applyAttrs({ label: clean || null });
  };
  labelInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') commitLabel();
    else if (e.key === 'Escape') closeDialog();
  });
  labelInput.addEventListener('change', commitLabel);
  labelRow.appendChild(labelInput);
  dialog.appendChild(labelRow);

  // --- Alt text input row ---
  const altRow = document.createElement('div');
  altRow.classList.add('typst-image-dialog-row');

  const altLabel = document.createElement('span');
  altLabel.classList.add('typst-image-dialog-label');
  altLabel.textContent = t().editorLib.imageAltLabel;
  altRow.appendChild(altLabel);

  const altInput = document.createElement('input');
  altInput.classList.add('typst-image-dialog-input');
  altInput.type = 'text';
  altInput.placeholder = t().editorLib.imageAltPlaceholder;
  altInput.value = node.attrs.alt || '';
  altInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      applyAttrs({ alt: altInput.value.trim() || null });
    } else if (e.key === 'Escape') {
      closeDialog();
    }
  });
  altInput.addEventListener('change', () => {
    applyAttrs({ alt: altInput.value.trim() || null });
  });
  altRow.appendChild(altInput);
  dialog.appendChild(altRow);

  document.body.appendChild(dialog);
  let floating: FloatingHandle | null = attachFloating(
    dialog,
    () => (img.isConnected ? img.getBoundingClientRect() : dom.getBoundingClientRect()),
    { prefer: 'below', cap: true, observe: dom },
  );
  let unbindOutside: (() => void) | null = closeOnOutside(() => [dialog, img], () => closeDialog());

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') closeDialog();
  }
  document.addEventListener('keydown', onKeydown);

  function closeDialog() {
    document.removeEventListener('keydown', onKeydown);
    floating?.stop();
    floating = null;
    unbindOutside?.();
    unbindOutside = null;
    dialog.remove();
    if (activeImageDialog?.close === closeDialog) {
      activeImageDialog = null;
    }
  }

  activeImageDialog = { anchor: dom, close: closeDialog };
}

/**
 * Custom TipTap node for Typst images (both bare `#image(...)` and simple
 * `#figure(image(...), caption: [...]) <fig:...>`).
 */
export const TypstImage = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: null },
      width: { default: null },
      align: { default: null },
      caption: { default: null },
      label: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          return {
            src: el.getAttribute('data-src') || el.getAttribute('src') || '',
            alt: el.getAttribute('alt'),
            width: el.getAttribute('width'),
          };
        },
      },
    ];
  },

  renderHTML({ node }) {
    return [
      'img',
      {
        src: isIpadHost() ? '' : resolveImageSrc(node.attrs.src),
        'data-src': node.attrs.src,
        alt: node.attrs.alt,
        width: node.attrs.width,
      },
    ];
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      let currentNode = node;

      const dom = document.createElement('div');
      dom.classList.add('typst-image-block');
      if (node.attrs.align) {
        dom.style.textAlign = node.attrs.align;
      }

      const img = document.createElement('img');
      applyImageSrc(img, node.attrs.src);
      img.alt = node.attrs.alt || '';
      if (node.attrs.width) {
        img.style.width = node.attrs.width;
      }
      if (node.attrs.align === 'center' || node.attrs.align === 'right') {
        img.style.display = 'inline-block';
      }
      img.draggable = false;

      img.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showImageDialog(dom, img, currentNode, getPos, editor);
      });

      img.addEventListener('error', () => {
        img.style.display = 'none';
        placeholder.style.display = '';
      });

      img.addEventListener('load', () => {
        img.style.display = '';
        placeholder.style.display = 'none';
      });

      const placeholder = document.createElement('div');
      placeholder.classList.add('typst-image-placeholder');
      placeholder.textContent = node.attrs.src || t().editorLib.imageNoImage;
      placeholder.style.display = 'none';

      const captionBar = document.createElement('div');
      captionBar.classList.add('typst-image-caption-bar');
      const paintCaption = (attrs: Record<string, any>) => {
        const cap = String(attrs.caption ?? '').trim();
        const lbl = String(attrs.label ?? '').trim();
        captionBar.replaceChildren();
        if (!cap && !lbl) {
          captionBar.style.display = 'none';
          return;
        }
        captionBar.style.display = '';
        if (cap) {
          const prefix = document.createElement('span');
          prefix.classList.add('typst-image-caption-prefix');
          prefix.textContent = `${t().editorLib.imageFigurePrefix}:`;
          captionBar.appendChild(prefix);

          const text = document.createElement('span');
          text.textContent = cap;
          captionBar.appendChild(text);
        }
        if (lbl) {
          const badge = document.createElement('span');
          badge.classList.add('typst-image-caption-label');
          badge.textContent = `<${lbl}>`;
          captionBar.appendChild(badge);
        }
      };
      paintCaption(node.attrs);
      captionBar.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showImageDialog(dom, img, currentNode, getPos, editor);
      });

      const pathLabel = document.createElement('div');
      pathLabel.classList.add('typst-image-path');
      pathLabel.textContent = node.attrs.src;

      dom.appendChild(img);
      dom.appendChild(placeholder);
      dom.appendChild(captionBar);
      dom.appendChild(pathLabel);

      const doneBtn = document.createElement('button');
      doneBtn.classList.add('typst-raw-done');
      doneBtn.textContent = t().editorLib.blockDone;
      doneBtn.title = t().editorLib.blockDoneTooltip;
      doneBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof getPos === 'function') {
          const pos = getPos();
          if (pos !== undefined) {
            const endPos = pos + currentNode.nodeSize;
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

      return {
        dom,
        stopEvent: (event: Event) => {
          const target = event.target as HTMLElement;
          if (target?.tagName === 'BUTTON') return true;
          if (target?.closest('.typst-image-dialog')) return true;
          return false;
        },
        ignoreMutation: () => true,
        update(updatedNode) {
          if (updatedNode.type.name !== 'image') return false;
          currentNode = updatedNode;
          applyImageSrc(img, updatedNode.attrs.src);
          img.alt = updatedNode.attrs.alt || '';
          img.style.width = updatedNode.attrs.width || '';
          if (updatedNode.attrs.align) {
            dom.style.textAlign = updatedNode.attrs.align;
            img.style.display =
              updatedNode.attrs.align === 'center' || updatedNode.attrs.align === 'right'
                ? 'inline-block'
                : '';
          } else {
            dom.style.textAlign = '';
            img.style.display = '';
          }
          paintCaption(updatedNode.attrs);
          pathLabel.textContent = updatedNode.attrs.src;
          placeholder.textContent = updatedNode.attrs.src || t().editorLib.imageNoImage;
          return true;
        },
        destroy() {
          if (activeImageDialog?.anchor === dom) {
            activeImageDialog.close();
          }
        },
      };
    };
  },
});
