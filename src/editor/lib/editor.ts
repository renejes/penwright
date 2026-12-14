import { Editor, Extension, textInputRule } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { cleanPastedHtml } from '../../shared/pasteClean';
import { TypstRawBlock } from './typstRawBlock';
import { TypstImage } from './typstImage';
import { TypstTable, TypstTableRow, TypstTableCell, TypstTableHeader, TableParams } from './typstTable';
import { TypstFootnote } from './typstFootnote';
import { TypstCitation } from './typstCitation';
import { TypstReference } from './typstReference';
import { TypstBibliography } from './typstBibliography';
import { TypstOutline } from './typstOutline';
import { TypstPagebreak } from './typstPagebreak';
import { CitationSuggestion } from './citationSuggestion';
import { TextColor, Highlight, Underline, Superscript, Subscript, Smallcaps, TextFont, TextSize } from './typstMarks';
import { TypstComment } from './typstComment';
import { TermList, TermItem, TermTerm, TermDescription } from './typstTermList';
import { TextAlign } from './typstTextAlign';
import { HeadingLabel } from './typstHeadingLabel';
import { ListAttachment } from './typstListAttach';
import { MAGAZINE_NODES } from './typstMagazine';
import { SlashCommands } from './slashCommands';
import { CommentDecorations } from './commentDecorations';
import { SearchDecorations } from './searchDecorations';
import { PageMarkers } from './pageMarkers';
import { openLinkPopup } from './linkPopup';

/**
 * Sets the spellcheck language on the ProseMirror editor element.
 * Maps Typst language codes to BCP 47 tags for browser spellcheck.
 */
export function setEditorLanguage(editor: Editor, lang: string): void {
  const langMap: Record<string, string> = {
    en: 'en', de: 'de', fr: 'fr', es: 'es', it: 'it',
    pt: 'pt', nl: 'nl', sv: 'sv', da: 'da', nb: 'nb',
    fi: 'fi', pl: 'pl', ru: 'ru',
  };
  const bcp47 = langMap[lang] || lang || 'en';
  const el = editor.view.dom;
  el.setAttribute('lang', bcp47);
}

/** Subtle typographic prose shortcuts (`-- ` → `– `, `...` → `…`), undoable via Cmd+Z. */
const TypographicInput = Extension.create({
  name: 'typographicInput',
  addInputRules() {
    return [
      textInputRule({ find: /(?:^|[\s([„"'])(--\s)$/, replace: '– ' }),
      textInputRule({ find: /(\.\.\.)$/, replace: '…' }),
    ];
  },
});

/** Cmd+K shortcut for inserting/editing links via anchored popover */
const LinkShortcut = Extension.create({
  name: 'linkShortcut',
  addKeyboardShortcuts() {
    return {
      'Mod-k': () => {
        openLinkPopup(this.editor);
        return true;
      },
    };
  },
});

/** Handles drag & drop and paste of image files */
const ImageDropHandler = Extension.create({
  name: 'imageDropHandler',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('imageDropHandler'),
        props: {
          handleDrop(_view, event) {
            // Handle File objects (drag from OS file manager)
            const files = event.dataTransfer?.files;
            if (files && files.length > 0) {
              const imageFiles = Array.from(files).filter((f) =>
                f.type.startsWith('image/'),
              );
              if (imageFiles.length > 0) {
                event.preventDefault();
                for (const file of imageFiles) {
                  sendImageToExtension(file);
                }
                return true;
              }
            }

            // Handle URI drops (drag from VS Code file explorer)
            const uriList = event.dataTransfer?.getData('text/uri-list');
            if (uriList) {
              const imageExts = /\.(png|jpe?g|gif|svg|webp|bmp|ico)$/i;
              const uris = uriList.split('\n').map((u) => u.trim()).filter(Boolean);
              const imageUris = uris.filter((u) => imageExts.test(u));
              if (imageUris.length > 0) {
                event.preventDefault();
                for (const uri of imageUris) {
                  sendImagePathToExtension(uri);
                }
                return true;
              }
            }

            return false;
          },
          handlePaste(_view, event) {
            const files = event.clipboardData?.files;
            if (!files || files.length === 0) return false;

            const imageFiles = Array.from(files).filter((f) =>
              f.type.startsWith('image/'),
            );
            if (imageFiles.length === 0) return false;

            event.preventDefault();
            for (const file of imageFiles) {
              sendImageToExtension(file);
            }
            return true;
          },
        },
      }),
    ];
  },
});

function sendImageToExtension(file: File) {
  const reader = new FileReader();
  reader.onload = () => {
    const base64 = (reader.result as string).split(',')[1];
    const vscodeApi = (
      window as unknown as {
        penwrightApi: { postMessage(msg: unknown): void };
      }
    ).penwrightApi;
    if (vscodeApi) {
      vscodeApi.postMessage({
        type: 'dropImage',
        name: file.name || `image.${file.type.split('/')[1] || 'png'}`,
        data: base64,
      });
    }
  };
  reader.readAsDataURL(file);
}

function sendImagePathToExtension(uri: string) {
  const vscodeApi = (
    window as unknown as {
      penwrightApi: { postMessage(msg: unknown): void };
    }
  ).penwrightApi;
  if (vscodeApi) {
    vscodeApi.postMessage({
      type: 'dropImagePath',
      path: uri,
    });
  }
}

/**
 * Creates a TipTap editor instance with the Penwright schema.
 * Includes StarterKit, Link, SlashCommands, and the custom typstRawBlock node.
 */
export function createEditor(
  element: HTMLElement,
  options: {
    /** `docChanged` lets callers skip work on selection-only transactions. */
    onTransaction?: (props: { docChanged: boolean }) => void;
    onUpdate?: () => void;
  } = {},
): Editor {
  const editor = new Editor({
    element,
    editorProps: {
      attributes: {
        spellcheck: 'true',
      },
      transformPastedHTML(html) {
        return cleanPastedHtml(html);
      },
    },
    extensions: [
      StarterKit.configure({
        link: false,
      }),
      Link.configure({
        autolink: false,
        openOnClick: false,
        HTMLAttributes: { target: null, rel: null },
      }),
      LinkShortcut,
      TypographicInput,
      SlashCommands,
      TypstRawBlock,
      TypstImage,
      TypstFootnote,
      TypstCitation,
      TypstReference,
      TypstBibliography,
      TypstOutline,
      TypstPagebreak,
      CitationSuggestion,
      TypstTable,
      TypstTableRow,
      TypstTableCell,
      TypstTableHeader,
      TextColor,
      TextFont,
      TextSize,
      Highlight,
      TypstComment,
      TermList,
      TermItem,
      TermTerm,
      TermDescription,
      Underline,
      Superscript,
      Subscript,
      Smallcaps,
      TextAlign,
      HeadingLabel,
      ListAttachment,
      TableParams,
      ...MAGAZINE_NODES,
      ImageDropHandler,
      CommentDecorations,
      SearchDecorations,
      PageMarkers,
    ],
    content: { type: 'doc', content: [{ type: 'paragraph' }] },
    onTransaction: options.onTransaction
      ? ({ transaction }) => options.onTransaction!({ docChanged: transaction.docChanged })
      : undefined,
    onUpdate: options.onUpdate,
  });
  return editor;
}
