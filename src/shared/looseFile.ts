/**
 * A file the user adds beside the manuscript. It is never an `#include`.
 * Markdown and loose Typst both live under `notes/`, so a top-level `.typ`
 * cannot be mistaken for the document root.
 */

export type LooseFileKind = 'typ' | 'md';

export const LOOSE_FILE_DIR = 'notes';

export function planLooseFile(
  kind: LooseFileKind,
  rawName: string,
  taken: (rel: string) => boolean,
): { ok: true; rel: string; content: string } | { ok: false; reason: 'empty' | 'invalid' } {
  if (kind !== 'typ' && kind !== 'md') return { ok: false, reason: 'invalid' };
  const stem = rawName
    .trim()
    .replace(/\.(typ|md)$/i, '')
    .replace(/[/\\:*?"<>|]/g, '')
    .replace(/^\.+/, '')
    .trim();
  if (!stem || stem === '.' || stem === '..') return { ok: false, reason: stem ? 'invalid' : 'empty' };

  let rel = `${LOOSE_FILE_DIR}/${stem}.${kind}`;
  let n = 2;
  while (taken(rel)) {
    rel = `${LOOSE_FILE_DIR}/${stem}-${n}.${kind}`;
    n += 1;
  }
  const title = stem.charAt(0).toUpperCase() + stem.slice(1);
  const content = kind === 'md' ? `# ${title}\n\n` : `// ${title}\n\n`;
  return { ok: true, rel, content };
}
