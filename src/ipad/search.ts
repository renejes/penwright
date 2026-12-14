/**
 * Project-wide Search & Replace for the iPad host.
 *
 * Matches the exact IPC contract of `src/main/projectSearch.ts` so both
 * `ProjectSearchPanel.svelte` (Cmd+Shift+F) and Preview → Source click-to-jump
 * work identically on iPad. Respects the iPad invariant that `style.typ` is
 * never overwritten by replace-all.
 */

import type { ProjectFs } from './projectFs';
import { saveRefusal } from './writingSurface';

export interface IpadSearchOptions {
  query: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  regex: boolean;
  includeBib: boolean;
}

export interface IpadSearchMatch {
  line: number;
  col: number;
  matchText: string;
  lineText: string;
  matchStart: number;
  matchEnd: number;
}

export interface IpadSearchFileResult {
  filePath: string;
  relPath: string;
  matches: IpadSearchMatch[];
}

export interface IpadSearchResults {
  files: IpadSearchFileResult[];
  totalMatches: number;
  truncated: boolean;
  error?: string;
}

export interface IpadReplaceOptions extends IpadSearchOptions {
  replacement: string;
}

export interface IpadReplaceResults {
  filesChanged: number;
  totalReplacements: number;
  changedRels: string[];
  error?: string;
}

const IGNORED_DIRS = new Set([
  '.git',
  '.penwright',
  'penwright',
  'versions',
  'sources',
  'comments',
  'assets',
  'node_modules',
  'dist',
  'build',
]);

const MAX_TOTAL_MATCHES = 1000;
const MAX_CONTEXT_LEN = 240;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRegex(opts: IpadSearchOptions): RegExp | { error: string } {
  let pattern = opts.regex ? opts.query : escapeRegex(opts.query);
  if (opts.wholeWord) {
    pattern = `(?<!\\w)(?:${pattern})(?!\\w)`;
  }
  const flags = opts.caseSensitive ? 'g' : 'gi';
  try {
    return new RegExp(pattern, flags);
  } catch (err) {
    return { error: String(err) };
  }
}

function clipContext(
  line: string,
  matchStart: number,
  matchEnd: number,
): { lineText: string; matchStart: number; matchEnd: number } {
  if (line.length <= MAX_CONTEXT_LEN) {
    return { lineText: line, matchStart, matchEnd };
  }
  const half = Math.floor(MAX_CONTEXT_LEN / 2);
  const winStart = Math.max(0, matchStart - half);
  const winEnd = Math.min(line.length, winStart + MAX_CONTEXT_LEN);
  const adjustedStart = Math.max(0, winEnd - MAX_CONTEXT_LEN);
  const lineText =
    (adjustedStart > 0 ? '…' : '')
    + line.slice(adjustedStart, winEnd)
    + (winEnd < line.length ? '…' : '');
  const ellipsisOffset = adjustedStart > 0 ? 1 : 0;
  return {
    lineText,
    matchStart: matchStart - adjustedStart + ellipsisOffset,
    matchEnd: matchEnd - adjustedStart + ellipsisOffset,
  };
}

async function collectSearchableRels(
  fs: ProjectFs,
  includeBib: boolean,
): Promise<string[]> {
  const out = new Set<string>();

  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > 6) return;
    let items: Array<{ name: string; path: string; isDir?: boolean }>;
    try {
      items = await fs.readDir(dir);
    } catch {
      return;
    }
    for (const item of items) {
      if (!item.name || item.name.startsWith('.')) continue;
      if (IGNORED_DIRS.has(item.name)) continue;
      const rel = dir ? `${dir}/${item.name}` : item.name;
      const lower = item.name.toLowerCase();
      const isMatchExt = lower.endsWith('.typ') || (includeBib && lower.endsWith('.bib'));
      const isDir = item.isDir === true || (!item.name.includes('.') && !isMatchExt);
      if (isDir) {
        await walk(rel, depth + 1);
      } else if (isMatchExt) {
        out.add(rel);
      }
    }
  }

  await walk('', 0);
  if (!out.has('main.typ') && await fs.exists('main.typ').catch(() => false)) {
    out.add('main.typ');
  }
  return [...out].sort();
}

export async function searchIpadProject(
  fs: ProjectFs,
  opts: IpadSearchOptions,
  live?: { rel: string; content: string } | null,
): Promise<IpadSearchResults> {
  if (!opts.query) {
    return { files: [], totalMatches: 0, truncated: false };
  }
  const re = buildRegex(opts);
  if ('error' in re) {
    return { files: [], totalMatches: 0, truncated: false, error: re.error };
  }

  const rels = await collectSearchableRels(fs, opts.includeBib);
  const files: IpadSearchFileResult[] = [];
  let total = 0;
  let truncated = false;

  outer: for (const rel of rels) {
    if (saveRefusal(rel)) continue;
    let content: string;
    if (live && live.rel === rel) {
      content = live.content;
    } else {
      try {
        content = await fs.readText(rel);
      } catch {
        continue;
      }
    }

    const lines = content.split('\n');
    const matches: IpadSearchMatch[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line)) !== null) {
        if (m[0].length === 0) {
          re.lastIndex += 1;
          if (re.lastIndex > line.length) break;
          continue;
        }
        const clipped = clipContext(line, m.index, m.index + m[0].length);
        matches.push({
          line: i + 1,
          col: m.index + 1,
          matchText: m[0],
          lineText: clipped.lineText,
          matchStart: clipped.matchStart,
          matchEnd: clipped.matchEnd,
        });
        total += 1;
        if (total >= MAX_TOTAL_MATCHES) {
          truncated = true;
          break;
        }
      }
      if (truncated) break;
    }
    if (matches.length > 0) {
      files.push({ filePath: rel, relPath: rel, matches });
    }
    if (truncated) break outer;
  }

  return { files, totalMatches: total, truncated };
}

export async function replaceInIpadProject(
  fs: ProjectFs,
  opts: IpadReplaceOptions,
  live?: { rel: string; content: string } | null,
  onFileChanged?: (rel: string, nextContent: string) => void,
): Promise<IpadReplaceResults> {
  if (!opts.query) {
    return { filesChanged: 0, totalReplacements: 0, changedRels: [] };
  }
  const re = buildRegex(opts);
  if ('error' in re) {
    return { filesChanged: 0, totalReplacements: 0, changedRels: [], error: re.error };
  }

  const rels = await collectSearchableRels(fs, opts.includeBib);
  let filesChanged = 0;
  let totalReplacements = 0;
  const changedRels: string[] = [];

  for (const rel of rels) {
    if (saveRefusal(rel)) continue;
    // Preserve iPad invariant: design file stays untouched on iPad.
    const base = rel.split('/').pop() ?? rel;
    if (base === 'style.typ') continue;

    let content: string;
    if (live && live.rel === rel) {
      content = live.content;
    } else {
      try {
        content = await fs.readText(rel);
      } catch {
        continue;
      }
    }

    re.lastIndex = 0;
    let count = 0;
    let replaced: string;
    if (opts.regex) {
      for (const _m of content.matchAll(re)) count += 1;
      re.lastIndex = 0;
      replaced = count > 0 ? content.replace(re, opts.replacement) : content;
    } else {
      replaced = content.replace(re, () => {
        count += 1;
        return opts.replacement;
      });
    }

    if (count > 0 && replaced !== content) {
      await fs.writeText(rel, replaced);
      onFileChanged?.(rel, replaced);
      filesChanged += 1;
      totalReplacements += count;
      changedRels.push(rel);
    }
  }

  return { filesChanged, totalReplacements, changedRels };
}
