/**
 * iPad writing session. Reads and writes project files and never serializes
 * Typst. The editor's serializer is the only writer of chapter bytes — `edit`
 * stores that string unchanged. Recovery is the one exception: auto-backups
 * and AI snapshots live in `.penwright/backups` and `.penwright/ai-snapshots`,
 * the same folders the Mac uses. Locks and `.penwright/typeset` stay refused.
 */

import { parseBibFile } from '../shared/bibParser';
import { buildProjectOverview, type ProjectOverview } from '../shared/projectOverview';
import { countCitationUsage } from '../shared/citationUsage';
import { inferStyleFromTypst } from '../shared/styleInference';
import { getSectionStyleId } from '../shared/styleParser';
import { sanitizeProjectStyle, type ProjectStyle } from '../shared/styleTypes';
import { planLooseFile, type LooseFileKind } from '../shared/looseFile';
import { refTypeFromLabel } from '../shared/refLabels';
import {
  sourceOfVersion,
  suggestVersionName,
  swapped,
  versionFileRel,
  type VersionGroup,
} from '../shared/chapterVersions';
import {
  conflictVersionName,
  parseCloudConflict,
  scanCloudConflicts,
  type CloudConflictInfo,
} from '../shared/cloudConflicts';
import { commentId, parseComment, serializeComment, type CommentFile } from './commentFiles';
import type { ProjectFs, TreeEntry } from './projectFs';
import {
  replaceInIpadProject,
  searchIpadProject,
  type IpadReplaceOptions,
  type IpadReplaceResults,
  type IpadSearchOptions,
  type IpadSearchResults,
} from './search';
import {
  applyBackup,
  createBackup,
  listAiSnapshots,
  listBackups,
  publishSnapshotLimit,
  undoLastAi,
  type BackupSnapshot,
} from './recovery';
import {
  appendInclude,
  bibReadOrder,
  bytesForDisk,
  chooseInitialTyp,
  documentLang,
  entryKind,
  joinRel,
  MAC_ONLY_HINT,
  relativeBetween,
  safeAssetName,
  saveRefusal,
} from './writingSurface';

export interface HostMessage {
  type: string;
  [key: string]: unknown;
}

export type OpenResult = 'editor' | 'textviewer' | 'pdfviewer' | 'mac-only';

const TEXT_EXT = /\.(bib|txt|md|mdx|yaml|yml|toml|json|csv|tex)$/i;
const MAC_ONLY_EXT = /\.(docx|doc)$/i;

/** Base64 the desktop PDF viewer already expects from `textfile:readBinary`. */
export function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export class IpadProject {
  currentRel: string | null = null;
  currentContent = '';
  folderName = '';
  private lastDiskContent: string | null = null;
  private lastDiskCheckMs = 0;

  constructor(
    private readonly fs: ProjectFs,
    private readonly emit: (msg: HostMessage) => void,
    private readonly onFileMutated?: (rel: string, content: string | Uint8Array | null) => void,
  ) {}

  getProjectFs(): ProjectFs {
    return this.fs;
  }

  getLiveOverride(): { rel: string; content: string } | null {
    return this.currentRel ? { rel: this.currentRel, content: this.currentContent } : null;
  }

  async resolveCompileRoot(): Promise<string | null> {
    return this.rootRel();
  }

  async search(opts: IpadSearchOptions): Promise<IpadSearchResults> {
    return searchIpadProject(this.fs, opts, this.getLiveOverride());
  }

  async replaceAll(opts: IpadReplaceOptions): Promise<IpadReplaceResults> {
    const result = await replaceInIpadProject(
      this.fs,
      opts,
      this.getLiveOverride(),
      (rel, nextContent) => {
        if (this.currentRel === rel) {
          this.currentContent = nextContent;
          this.emit({ type: 'update', content: nextContent });
        }
        this.onFileMutated?.(rel, nextContent);
      },
    );
    if (result.filesChanged > 0) this.emit({ type: 'filetreeChanged' });
    return result;
  }

  async saveExportedPdf(bytes: Uint8Array): Promise<string> {
    const rawName = (this.folderName || 'document')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const base = rawName || 'document';
    const rel = `${base}.pdf`;
    await this.fs.writeBytes(rel, bytes);
    this.emit({ type: 'filetreeChanged' });
    return rel;
  }

  async activate(name: string, prefer?: string): Promise<void> {
    this.folderName = name;
    this.emit({ type: 'projectOpened', name });
    let rels: string[] = [];
    let listError = '';
    try {
      rels = await this.collectFiles('');
    } catch (err) {
      listError = err instanceof Error ? err.message : String(err);
    }
    rels = await this.withMainTyp(rels);
    const preferred = prefer && rels.includes(prefer) ? prefer : chooseInitialTyp(rels);
    const order = preferred
      ? [preferred, ...rels.filter((p) => p.endsWith('.typ') && p !== preferred && !saveRefusal(p) && !p.endsWith('/style.typ') && p !== 'style.typ')]
      : [];
    let lastError = '';
    for (const rel of order) {
      try {
        const result = await this.openRel(rel);
        if (result === 'editor') return;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }
    this.emit({ type: 'filetreeChanged' });
    const saw = rels.filter((p) => !p.endsWith('/style.typ') && p !== 'style.typ').slice(0, 8);
    const onlyStyle = rels.some((p) => p === 'style.typ' || p.endsWith('/style.typ'));
    if (lastError) {
      this.emit({ type: 'hostNotice', message: lastError });
    } else if (order.length === 0) {
      this.emit({
        type: 'hostNotice',
        message: listError
          ? listError
          : onlyStyle
            ? 'style.typ ist nur die Gestaltung. In diesem Ordner liegt daneben keine Kapiteldatei.'
            : saw.length
              ? `Keine Kapiteldatei zum Öffnen. Gesehen: ${saw.join(', ')}`
              : 'In diesem Ordner liegt keine Kapiteldatei (.typ).',
      });
    }
  }

  async listTree(): Promise<{ dir: string; entries: TreeEntry[]; hasParent: boolean }> {
    let entries: TreeEntry[] = [];
    try {
      entries = await this.buildTree('');
    } catch {
      entries = [];
    }
    if (!entries.some((e) => e.name === 'main.typ' && !e.isDir)) {
      try {
        await this.fs.readText('main.typ');
        entries = [{ name: 'main.typ', path: 'main.typ', isDir: false }, ...entries];
      } catch {
        /* this project has no main.typ */
      }
    }
    return { dir: this.folderName, entries, hasParent: false };
  }

  /**
   * Same gesture as the desktop Chapters tab: `chapters/new-chapter.typ`
   * plus an `#include` in the document root, never in the open chapter.
   */
  async addChapter(): Promise<{ ok: boolean; error?: string }> {
    const root = await this.rootRel();
    if (!root) return { ok: false, error: 'Kein Dokument gefunden.' };
    const rootContent = this.currentRel === root
      ? this.currentContent
      : await this.fs.readText(root);
    let rel = 'chapters/new-chapter.typ';
    let n = 2;
    while (await this.fs.exists(rel)) {
      rel = `chapters/new-chapter-${n}.typ`;
      n += 1;
    }
    const stem = rel.split('/').pop()!.replace(/\.typ$/i, '').replace(/-/g, ' ');
    const title = stem.charAt(0).toUpperCase() + stem.slice(1);
    const nextRoot = appendInclude(rootContent, rel);
    const chapterText = `= ${title}\n\n`;
    await this.fs.writeText(rel, chapterText);
    await this.fs.writeText(root, nextRoot);
    this.onFileMutated?.(rel, chapterText);
    this.onFileMutated?.(root, nextRoot);
    if (this.currentRel === root) {
      this.currentContent = nextRoot;
      this.emit({ type: 'update', content: nextRoot });
    }
    this.emit({ type: 'filetreeChanged' });
    return { ok: true };
  }

  async validateIncludes(paths: string[]): Promise<boolean[]> {
    const base = this.currentRel?.includes('/')
      ? this.currentRel.slice(0, this.currentRel.lastIndexOf('/'))
      : '';
    const out: boolean[] = [];
    for (const rel of paths) {
      const joined = joinRel(base, rel);
      out.push(joined ? await this.fs.exists(joined).catch(() => false) : false);
    }
    return out;
  }

  async openInclude(rel: string): Promise<OpenResult | undefined> {
    const base = this.currentRel?.includes('/')
      ? this.currentRel.slice(0, this.currentRel.lastIndexOf('/'))
      : '';
    const joined = joinRel(base, rel);
    if (!joined) return 'mac-only';
    return this.openRel(joined);
  }

  async listComments(opts: { forFile?: string; includeResolved?: boolean }): Promise<CommentFile[]> {
    let names: string[] = [];
    try {
      const items = await this.fs.readDir('comments');
      names = items.filter((i) => i.name.endsWith('.md')).map((i) => i.name);
    } catch {
      return [];
    }
    const out: CommentFile[] = [];
    for (const name of names) {
      try {
        const text = await this.fs.readText(`comments/${name}`);
        const parsed = parseComment(text, `comments/${name}`);
        if (!parsed) continue;
        if (opts.forFile && parsed.file !== opts.forFile) continue;
        if (opts.includeResolved === false && parsed.resolved) continue;
        out.push(parsed);
      } catch { /* skip a broken file */ }
    }
    out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return out;
  }

  async createComment(args: {
    file?: string;
    anchor?: string;
    rangeStart?: number;
    rangeEnd?: number;
    body?: string;
    author?: string;
  }): Promise<CommentFile | null> {
    if (!args.file || !args.anchor) return null;
    const id = commentId();
    const meta = {
      id,
      file: args.file.replace(/\\/g, '/'),
      anchor: args.anchor,
      rangeStart: Math.max(0, Math.floor(args.rangeStart ?? 0)),
      rangeEnd: Math.max(args.rangeStart ?? 0, Math.floor(args.rangeEnd ?? 0)),
      author: args.author?.trim() || 'Unknown',
      date: new Date().toISOString(),
      resolved: false,
    };
    const body = args.body ?? '';
    const filePath = `comments/${id}.md`;
    await this.fs.writeText(filePath, serializeComment(meta, body));
    return { ...meta, body, filePath };
  }

  async updateComment(id: string, patch: { body?: string; resolved?: boolean }): Promise<CommentFile | null> {
    const existing = (await this.listComments({})).find((c) => c.id === id);
    if (!existing) return null;
    const next = {
      ...existing,
      resolved: patch.resolved !== undefined ? patch.resolved : existing.resolved,
    };
    const body = patch.body !== undefined ? patch.body : existing.body;
    await this.fs.writeText(existing.filePath, serializeComment(next, body));
    return { ...next, body };
  }

  async deleteComment(id: string): Promise<boolean> {
    const existing = (await this.listComments({})).find((c) => c.id === id);
    if (!existing) return false;
    try {
      await this.fs.remove(existing.filePath);
      return true;
    } catch {
      return false;
    }
  }

  private async rootRel(): Promise<string | null> {
    for (const name of ['main.typ', 'document.typ', 'index.typ']) {
      if (await this.fs.exists(name)) return name;
    }
    if (this.currentRel?.endsWith('.typ') && !this.currentRel.endsWith('style.typ')) return this.currentRel;
    return null;
  }

  private async withMainTyp(rels: string[]): Promise<string[]> {
    if (rels.includes('main.typ')) return rels;
    try {
      await this.fs.readText('main.typ');
      return ['main.typ', ...rels];
    } catch {
      return rels;
    }
  }

  async openRel(rel: string): Promise<OpenResult | undefined> {
    const refusal = saveRefusal(rel);
    if (refusal) return 'mac-only';
    const base = rel.split('/').pop() ?? rel;
    if (base === 'style.typ') {
      this.emit({
        type: 'hostNotice',
        message: 'style.typ ist die Gestaltung und bleibt auf dem iPad unangetastet. Die Kapitel kannst du hier bearbeiten.',
      });
      return 'mac-only';
    }
    if (base.toLowerCase().endsWith('.pdf')) {
      this.emit({ type: 'openPdfFile', path: rel });
      return 'pdfviewer';
    }
    if (MAC_ONLY_EXT.test(base)) return 'mac-only';

    if (rel.endsWith('.typ')) {
      const content = await this.fs.readText(rel);
      this.currentRel = rel;
      this.currentContent = content;
      this.lastDiskContent = content;
      this.lastDiskCheckMs = Date.now();
      const dir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
      this.emit({ type: 'documentBaseUri', uri: dir });
      this.emit({ type: 'update', content });
      const lang = documentLang(content);
      if (lang) this.emit({ type: 'documentLang', lang });
      this.emit({ type: 'currentFile', path: rel });
      this.emit({ type: 'filetreeChanged' });
      await this.pushCitations();
      return 'editor';
    }

    if (TEXT_EXT.test(base)) {
      this.emit({ type: 'openTextFile', path: rel });
      return 'textviewer';
    }
    return 'mac-only';
  }

  /**
   * Checks whether the active file changed on disk (e.g. Dropbox synced edits
   * from the Mac while the iPad was asleep). If the local buffer is clean,
   * seamlessly reloads the new text; if both sides diverged, emits a
   * `syncConflict` event instead of clobbering either side.
   */
  async checkExternalSync(): Promise<'unchanged' | 'reloaded' | 'conflict'> {
    if (!this.currentRel || saveRefusal(this.currentRel)) return 'unchanged';
    let disk: string;
    try {
      disk = await this.fs.readText(this.currentRel);
    } catch {
      return 'unchanged';
    }
    this.lastDiskCheckMs = Date.now();
    if (this.lastDiskContent === null || disk === this.lastDiskContent || disk === this.currentContent) {
      this.lastDiskContent = disk;
      return 'unchanged';
    }
    if (this.currentContent === this.lastDiskContent) {
      this.currentContent = disk;
      this.lastDiskContent = disk;
      this.emit({ type: 'update', content: disk });
      this.emit({ type: 'saveStatus', saved: true });
      this.onFileMutated?.(this.currentRel, disk);
      return 'reloaded';
    }
    this.emit({
      type: 'syncConflict',
      file: this.currentRel,
      relPath: this.currentRel,
      localContent: this.currentContent,
      diskContent: disk,
    });
    return 'conflict';
  }

  /** Store serializer output. Refuses derived and dot paths. Does not re-serialize. */
  async edit(content: string): Promise<void> {
    if (!this.currentRel) return;
    if (saveRefusal(this.currentRel)) return;
    const bytes = bytesForDisk(content);
    if (bytes === this.currentContent) return;

    // Pre-write sync guard: if the file hasn't been checked recently, probe
    // disk before writing so a stale iPad buffer cannot overwrite fresh Mac
    // edits synced via Dropbox.
    if (this.lastDiskContent !== null && Date.now() - this.lastDiskCheckMs > 5000) {
      try {
        const disk = await this.fs.readText(this.currentRel);
        this.lastDiskCheckMs = Date.now();
        if (disk !== this.lastDiskContent && disk !== bytes) {
          this.currentContent = bytes;
          this.emit({
            type: 'syncConflict',
            file: this.currentRel,
            relPath: this.currentRel,
            localContent: bytes,
            diskContent: disk,
          });
          return;
        }
      } catch {
        /* file may not exist yet; proceed with write */
      }
    }

    await this.fs.writeText(this.currentRel, bytes);
    this.currentContent = bytes;
    this.lastDiskContent = bytes;
    this.lastDiskCheckMs = Date.now();
    this.onFileMutated?.(this.currentRel, bytes);
    this.emit({ type: 'saveStatus', saved: true });
  }

  async listCloudConflicts(): Promise<Array<CloudConflictInfo & { originalExists: boolean }>> {
    let rels: string[] = [];
    try {
      rels = await this.collectFiles('');
    } catch {
      return [];
    }
    const found = scanCloudConflicts(rels);
    const out: Array<CloudConflictInfo & { originalExists: boolean }> = [];
    for (const info of found) {
      const originalExists = await this.fs.exists(info.originalRel).catch(() => false);
      out.push({ ...info, originalExists });
    }
    return out;
  }

  async readCloudConflict(conflictRel: string): Promise<{
    info: CloudConflictInfo & { originalExists: boolean };
    originalContent: string;
    conflictContent: string;
  } | null> {
    const parsed = parseCloudConflict(conflictRel);
    if (!parsed || saveRefusal(parsed.conflictRel) || saveRefusal(parsed.originalRel)) return null;
    let conflictContent: string;
    try {
      conflictContent = await this.fs.readText(parsed.conflictRel);
    } catch {
      return null;
    }
    const originalExists = await this.fs.exists(parsed.originalRel).catch(() => false);
    let originalContent = '';
    if (this.currentRel === parsed.originalRel) {
      originalContent = this.currentContent;
    } else if (originalExists) {
      try {
        originalContent = await this.fs.readText(parsed.originalRel);
      } catch {
        originalContent = '';
      }
    }
    return {
      info: { ...parsed, originalExists },
      originalContent,
      conflictContent,
    };
  }

  private async archiveConflictVersion(sourceRel: string, baseName: string, content: string): Promise<string | undefined> {
    if (!sourceRel.toLowerCase().endsWith('.typ')) return undefined;
    let candidate = baseName;
    let rel = versionFileRel(sourceRel, candidate);
    let suffix = 2;
    while (rel && await this.fs.exists(rel).catch(() => false) && suffix < 100) {
      candidate = `${baseName}_${suffix}`;
      rel = versionFileRel(sourceRel, candidate);
      suffix += 1;
    }
    if (!rel) return undefined;
    await this.fs.writeText(rel, content);
    return rel;
  }

  async resolveCloudConflict(opts: {
    conflictRel: string;
    action: 'keep-original' | 'use-conflict' | 'save-as-version';
    saveBackupVersion?: boolean;
  }): Promise<{ ok: boolean; archivedVersionRel?: string; error?: string }> {
    const detail = await this.readCloudConflict(opts.conflictRel);
    if (!detail) return { ok: false, error: 'Konfliktkopie nicht gefunden.' };
    const versionBase = conflictVersionName(detail.info);
    try {
      if (opts.action === 'save-as-version' || opts.action === 'keep-original') {
        const archived = (opts.action === 'save-as-version' || opts.saveBackupVersion !== false)
          ? await this.archiveConflictVersion(detail.info.originalRel, versionBase, detail.conflictContent)
          : undefined;
        await this.fs.remove(detail.info.conflictRel);
        this.emit({ type: 'filetreeChanged' });
        this.emit({ type: 'cloudConflictsChanged' });
        return { ok: true, archivedVersionRel: archived };
      }

      // action === 'use-conflict'
      const base = detail.info.originalRel.split('/').pop() ?? detail.info.originalRel;
      if (base === 'style.typ') {
        return { ok: false, error: 'style.typ bleibt auf dem iPad unangetastet. Bitte als Version ablegen oder am Mac auflösen.' };
      }
      const archived = detail.info.originalExists && opts.saveBackupVersion !== false
        ? await this.archiveConflictVersion(detail.info.originalRel, `Vor_${versionBase}`, detail.originalContent)
        : undefined;
      await this.fs.writeText(detail.info.originalRel, detail.conflictContent);
      await this.fs.remove(detail.info.conflictRel);
      if (this.currentRel === detail.info.originalRel) {
        this.currentContent = detail.conflictContent;
        this.lastDiskContent = detail.conflictContent;
        this.lastDiskCheckMs = Date.now();
        this.emit({ type: 'update', content: detail.conflictContent });
        this.emit({ type: 'saveStatus', saved: true });
      }
      this.onFileMutated?.(detail.info.originalRel, detail.conflictContent);
      this.emit({ type: 'filetreeChanged' });
      this.emit({ type: 'cloudConflictsChanged' });
      return { ok: true, archivedVersionRel: archived };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async resolveLiveConflict(opts: {
    action: 'use-disk' | 'keep-local' | 'save-both';
    diskContent?: string;
  }): Promise<{ ok: boolean; archivedVersionRel?: string; error?: string }> {
    if (!this.currentRel) return { ok: false, error: 'Keine aktive Datei.' };
    const rel = this.currentRel;
    const diskText = typeof opts.diskContent === 'string'
      ? opts.diskContent
      : await this.fs.readText(rel).catch(() => '');
    const now = new Date();
    const stamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    try {
      let archivedVersionRel: string | undefined;
      if (opts.action === 'use-disk') {
        archivedVersionRel = await this.archiveConflictVersion(rel, `Lokal_vor_Sync_${stamp}`, this.currentContent);
        this.currentContent = diskText;
        this.lastDiskContent = diskText;
        this.lastDiskCheckMs = Date.now();
        this.emit({ type: 'update', content: diskText });
        this.emit({ type: 'saveStatus', saved: true });
        this.onFileMutated?.(rel, diskText);
      } else {
        if (opts.action === 'save-both') {
          archivedVersionRel = await this.archiveConflictVersion(rel, `Extern_Sync_${stamp}`, diskText);
        }
        await this.fs.writeText(rel, this.currentContent);
        this.lastDiskContent = this.currentContent;
        this.lastDiskCheckMs = Date.now();
        this.emit({ type: 'saveStatus', saved: true });
        this.onFileMutated?.(rel, this.currentContent);
      }
      this.emit({ type: 'filetreeChanged' });
      return { ok: true, archivedVersionRel };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async writeTextFile(rel: string, content: string): Promise<void> {
    if (saveRefusal(rel)) throw new Error(MAC_ONLY_HINT);
    await this.fs.writeText(rel, content);
    this.onFileMutated?.(rel, content);
    this.emit({ type: 'filetreeChanged' });
  }

  async readBinaryFile(rel: string): Promise<string> {
    if (saveRefusal(rel)) throw new Error(MAC_ONLY_HINT);
    return bytesToBase64(await this.fs.readBytes(rel));
  }

  async readTextFile(rel: string): Promise<string> {
    if (saveRefusal(rel)) throw new Error(MAC_ONLY_HINT);
    return this.fs.readText(rel);
  }

  async readOptional(rel: string): Promise<string | null> {
    if (saveRefusal(rel)) return null;
    try {
      return await this.fs.readText(rel);
    } catch {
      return null;
    }
  }

  async listSourcePdfs(): Promise<string[]> {
    try {
      const items = await this.fs.readDir('sources');
      return items
        .filter((item) => !item.isDir && item.name.toLowerCase().endsWith('.pdf'))
        .map((item) => `sources/${item.name}`);
    } catch {
      return [];
    }
  }

  async mkdir(name: string): Promise<{ ok: boolean; error?: string }> {
    const clean = name.trim();
    if (!clean || clean.startsWith('.') || clean.includes('/') || clean.includes('\\')) {
      return { ok: false, error: MAC_ONLY_HINT };
    }
    await this.fs.mkdir(clean);
    this.emit({ type: 'filetreeChanged' });
    return { ok: true };
  }

  async createLooseFile(kind: LooseFileKind, name: string): Promise<{ ok: boolean; path?: string; error?: string }> {
    const blocked = new Set<string>();
    let plan = planLooseFile(kind, name, (rel) => blocked.has(rel));
    if (!plan.ok) return { ok: false, error: plan.reason === 'empty' ? 'Name fehlt.' : 'Name ungültig.' };
    let guard = 0;
    while (await this.fs.exists(plan.rel)) {
      blocked.add(plan.rel);
      plan = planLooseFile(kind, name, (rel) => blocked.has(rel));
      if (!plan.ok || ++guard > 100) return { ok: false, error: 'Name ungültig.' };
    }
    try {
      await this.fs.mkdir('notes');
    } catch {
      /* the folder is already there */
    }
    await this.fs.writeText(plan.rel, plan.content);
    this.emit({ type: 'filetreeChanged' });
    return { ok: true, path: plan.rel };
  }

  async placeImage(fileName: string, data: Uint8Array): Promise<string | null> {
    if (!this.currentRel) return null;
    const safe = safeAssetName(fileName);
    if (!safe) return null;
    let dest = `assets/${safe}`;
    if (await this.fs.exists(dest)) {
      const dot = safe.lastIndexOf('.');
      const stem = safe.slice(0, dot);
      const ext = safe.slice(dot);
      let n = 2;
      while (await this.fs.exists(`assets/${stem}-${n}${ext}`)) n++;
      dest = `assets/${stem}-${n}${ext}`;
    }
    try {
      await this.fs.mkdir('assets');
    } catch {
      /* the folder is already there */
    }
    await this.fs.writeBytes(dest, data);
    this.onFileMutated?.(dest, data);
    this.emit({ type: 'filetreeChanged' });
    const src = relativeBetween(this.currentRel, dest);
    this.emit({ type: 'insertImage', src });
    return src;
  }

  async readImage(src: string, baseDir: string): Promise<Uint8Array | null> {
    const rel = joinRel(baseDir, src);
    if (!rel) return null;
    try {
      return await this.fs.readBytes(rel);
    } catch {
      return null;
    }
  }

  async pushCitations(): Promise<void> {
    const rels = await this.collectFiles('');
    const chapterDir = this.currentRel?.includes('/')
      ? this.currentRel.slice(0, this.currentRel.lastIndexOf('/'))
      : '';
    const nearby = rels.filter((p) => {
      const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
      return dir === '' || dir === chapterDir;
    });
    const entries: Array<{ citekey: string; author: string; title: string; year: string; type: string }> = [];
    for (const bib of bibReadOrder(nearby)) {
      try {
        const text = await this.fs.readText(bib);
        for (const entry of parseBibFile(text)) {
          entries.push({
            citekey: entry.citekey,
            author: entry.author || entry.fields.author || '',
            title: entry.title || entry.fields.title || '',
            year: entry.year || entry.fields.year || entry.fields.date || '',
            type: entry.type,
          });
        }
      } catch {
        /* a missing bibliography is an empty completion list */
      }
    }
    this.emit({ type: 'citationData', entries });
  }

  async handle(msg: HostMessage): Promise<void> {
    switch (msg.type) {
      case 'ready':
        if (this.currentRel) await this.openRel(this.currentRel);
        break;
      case 'edit':
        await this.edit(typeof msg.content === 'string' ? msg.content : '');
        break;
      case 'requestCitations':
        await this.pushCitations();
        break;
      case 'deserializeError':
        console.error('[penwright] Deserialize error in renderer:', msg.error);
        break;
      case 'dropImagePath': {
        const raw = typeof msg.path === 'string' ? msg.path : '';
        if (this.currentRel && raw && !saveRefusal(raw)) {
          this.emit({ type: 'insertImage', src: relativeBetween(this.currentRel, raw) });
        }
        break;
      }
      default:
        break;
    }
  }

  /** Labels for the reference picker. Same shape the Mac scanner returns. */
  async listLabels(): Promise<{ labels: Array<{ label: string; type: string; caption: string; filePath: string; relPath: string; line: number }>; truncated: boolean }> {
    const labels: Array<{ label: string; type: string; caption: string; filePath: string; relPath: string; line: number }> = [];
    const re = /<([a-zA-Z][\w:.-]*)>/g;
    for (const rel of await this.collectFiles('')) {
      if (!rel.endsWith('.typ') || rel.startsWith('versions/')) continue;
      let text = '';
      try {
        text = rel === this.currentRel ? this.currentContent : await this.fs.readText(rel);
      } catch {
        continue;
      }
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i++) {
        re.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = re.exec(lines[i]))) {
          labels.push({
            label: match[1],
            type: refTypeFromLabel(match[1]),
            caption: match[1],
            filePath: rel,
            relPath: rel,
            line: i + 1,
          });
          if (labels.length >= 2000) return { labels, truncated: true };
        }
      }
    }
    return { labels, truncated: false };
  }

  async listVersions(): Promise<VersionGroup[]> {
    const files = await this.versionFiles('versions');
    const grouped = new Map<string, VersionGroup['versions']>();
    for (const file of files) {
      const source = sourceOfVersion(file);
      const base = file.split('/').pop() ?? '';
      if (!source || !base.toLowerCase().endsWith('.typ')) continue;
      const versions = grouped.get(source) ?? [];
      versions.push({ name: base.replace(/\.typ$/i, ''), path: file });
      grouped.set(source, versions);
    }
    return [...grouped.entries()]
      .map(([source, versions]) => ({
        source,
        versions: versions.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.source.localeCompare(b.source));
  }

  /**
   * Every version file under `versions/`. A folder named `main.typ` is the
   * chapter, not a file — the dot rule used for the rest of the project does
   * not apply here.
   */
  private async versionFiles(dir: string): Promise<string[]> {
    let entries: Array<{ name: string; path: string }> = [];
    try {
      entries = await this.fs.readDir(dir);
    } catch {
      return [];
    }
    const rest = dir === 'versions' ? '' : dir.startsWith('versions/') ? dir.slice('versions/'.length) : dir;
    const insideChapter = rest.endsWith('.typ') || rest.endsWith('.typst');
    const out: string[] = [];
    for (const entry of entries) {
      if (!entry.name || entry.name.startsWith('.')) continue;
      const child = `${dir}/${entry.name}`.replace(/\/+/g, '/');
      if (insideChapter) {
        if (entry.name.toLowerCase().endsWith('.typ')) out.push(child);
        continue;
      }
      const folder = !entry.name.includes('.') || entry.name.endsWith('.typ') || entry.name.endsWith('.typst');
      if (folder) out.push(...await this.versionFiles(child));
    }
    return out;
  }

  async suggestVersion(sourceRel: string): Promise<string> {
    const folder = `versions/${sourceRel}`;
    let names: string[] = [];
    try {
      names = (await this.fs.readDir(folder))
        .filter((e) => e.name.toLowerCase().endsWith('.typ'))
        .map((e) => e.name);
    } catch {
      names = [];
    }
    return suggestVersionName(sourceRel, names);
  }

  async createVersion(sourceRel: string, name: string, content: string): Promise<{ ok: boolean; path?: string; error?: string }> {
    const rel = versionFileRel(sourceRel, name);
    if (!rel) return { ok: false, error: 'name' };
    if (await this.fs.exists(rel)) return { ok: false, error: 'exists' };
    await this.fs.writeText(rel, content);
    this.emit({ type: 'filetreeChanged' });
    return { ok: true, path: rel };
  }

  async swapVersion(
    versionRel: string,
    liveContent?: string,
    versionContent?: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const source = sourceOfVersion(versionRel);
    if (!source) return { ok: false, error: 'name' };
    let versionText: string;
    let liveText: string;
    try {
      versionText = versionContent ?? await this.fs.readText(versionRel);
      liveText = liveContent ?? await this.fs.readText(source);
    } catch {
      return { ok: false, error: 'missing' };
    }
    const next = swapped(liveText, versionText);
    await this.fs.writeText(versionRel, next.version);
    await this.fs.writeText(source, next.live);
    this.onFileMutated?.(source, next.live);
    if (this.currentRel === source) {
      this.currentContent = next.live;
      this.lastDiskContent = next.live;
      this.lastDiskCheckMs = Date.now();
      this.emit({ type: 'update', content: next.live });
    } else if (this.currentRel === versionRel) {
      this.currentContent = next.version;
      this.lastDiskContent = next.version;
      this.lastDiskCheckMs = Date.now();
      this.emit({ type: 'update', content: next.version });
    }
    this.emit({ type: 'filetreeChanged' });
    return { ok: true };
  }

  async renameVersion(versionRel: string, name: string): Promise<{ ok: boolean; path?: string; error?: string }> {
    const source = sourceOfVersion(versionRel);
    const next = source ? versionFileRel(source, name) : null;
    if (!source || !next) return { ok: false, error: 'name' };
    if (next === versionRel) return { ok: true, path: versionRel };
    if (await this.fs.exists(next)) return { ok: false, error: 'exists' };
    let content: string;
    try {
      content = await this.fs.readText(versionRel);
    } catch {
      return { ok: false, error: 'missing' };
    }
    await this.fs.writeText(next, content);
    await this.fs.remove(versionRel);
    if (this.currentRel === versionRel) this.currentRel = next;
    this.emit({ type: 'filetreeChanged' });
    return { ok: true, path: next };
  }

  async createProjectBackup(maxCount: number): Promise<BackupSnapshot | null> {
    const live = this.currentRel
      ? { rel: this.currentRel, content: this.currentContent }
      : null;
    return createBackup(this.fs, live, maxCount);
  }

  async projectBackups(): Promise<BackupSnapshot[]> {
    return listBackups(this.fs);
  }

  async restoreBackup(stamp: string): Promise<{ ok: boolean; restored: number }> {
    const live = this.currentRel ? { rel: this.currentRel, content: this.currentContent } : undefined;
    const result = await applyBackup(this.fs, stamp, live);
    const open = result.files.find((file) => file.rel === this.currentRel);
    if (open) {
      this.currentContent = open.content;
      this.lastDiskContent = open.content;
      this.lastDiskCheckMs = Date.now();
      this.emit({ type: 'update', content: open.content });
    }
    for (const file of result.files) {
      this.onFileMutated?.(file.rel, file.content);
    }
    if (result.restored > 0) this.emit({ type: 'filetreeChanged' });
    return { ok: result.ok, restored: result.restored };
  }

  async aiSnapshots(): Promise<Array<{ timestamp: number; filePath: string; bytes: number }>> {
    return listAiSnapshots(this.fs);
  }

  async undoAiSnapshot(): Promise<{ undone: boolean; count: number }> {
    const result = await undoLastAi(this.fs, this.folderName);
    if (result.undone && result.rel && result.content !== null) {
      if (this.currentRel === result.rel) {
        this.currentContent = result.content;
        this.lastDiskContent = result.content;
        this.lastDiskCheckMs = Date.now();
        this.emit({ type: 'update', content: result.content });
      }
      this.onFileMutated?.(result.rel, result.content);
      this.emit({ type: 'filetreeChanged' });
    }
    return { undone: result.undone, count: result.count };
  }

  async publishAiLimit(limit: number): Promise<void> {
    await publishSnapshotLimit(this.fs, limit);
  }

  async deleteVersion(versionRel: string): Promise<{ ok: boolean; error?: string }> {
    if (!sourceOfVersion(versionRel)) return { ok: false, error: 'name' };
    try {
      await this.fs.remove(versionRel);
    } catch {
      return { ok: false, error: 'missing' };
    }
    this.emit({ type: 'filetreeChanged' });
    return { ok: true };
  }

  /** Project-wide outline and total word count across `#include`d chapters. */
  async getOverview(): Promise<ProjectOverview | null> {
    const rootRel = await this.rootRel();
    if (!rootRel) return null;
    const files = new Map<string, string>();
    for (const rel of await this.collectFiles('')) {
      if (!rel.endsWith('.typ') || rel.startsWith('versions/')) continue;
      if (rel === this.currentRel) {
        files.set(rel, this.currentContent);
        continue;
      }
      try {
        files.set(rel, await this.fs.readText(rel));
      } catch {
        /* ignore unreadable */
      }
    }
    return buildProjectOverview(
      rootRel,
      (rel) => files.get(rel) ?? null,
      this.currentRel ? { openRel: this.currentRel, openContent: this.currentContent } : undefined,
    );
  }

  /** Citation usage counts across all `.typ` files in the project. */
  async getCitationUsage(): Promise<{ counts: Record<string, number> }> {
    const files = new Map<string, string>();
    for (const rel of await this.collectFiles('')) {
      if (!rel.endsWith('.typ') || rel.startsWith('versions/') || rel === 'style.typ') continue;
      if (rel === this.currentRel) {
        files.set(rel, this.currentContent);
        continue;
      }
      try {
        files.set(rel, await this.fs.readText(rel));
      } catch {
        /* ignore */
      }
    }
    return { counts: countCitationUsage(files) };
  }

  /** Read-only visual style for the iPad Styled Sheet view (never mutates style.typ). */
  async getVisualStyle(): Promise<{ style: ProjectStyle | null; visualStyle: ProjectStyle | null; initialized: boolean }> {
    const styleJsonText = await this.readOptional('.penwright/style.json');
    if (styleJsonText) {
      try {
        const parsed = sanitizeProjectStyle(JSON.parse(styleJsonText));
        return { style: parsed, visualStyle: parsed, initialized: true };
      } catch {
        /* fall through to inference */
      }
    }
    const sources: string[] = [];
    const styleTyp = await this.readOptional('style.typ');
    if (styleTyp) sources.push(styleTyp);
    const rootRel = await this.rootRel();
    if (rootRel) {
      const rootText = rootRel === this.currentRel ? this.currentContent : await this.readOptional(rootRel);
      if (rootText) sources.push(rootText);
    }
    if (sources.length > 0) {
      const inferred = inferStyleFromTypst(sources);
      if (inferred.confident) {
        const visual = sanitizeProjectStyle(inferred.style);
        return { style: visual, visualStyle: visual, initialized: false };
      }
    }
    return { style: null, visualStyle: null, initialized: false };
  }

  /** Read-only section style id for the active chapter (for Styled Sheet view). */
  async getSectionContext(relPath: string): Promise<{ isChapter: boolean; styleId: string | null }> {
    const norm = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
    if (!norm || !norm.endsWith('.typ') || norm === 'style.typ') {
      return { isChapter: false, styleId: null };
    }
    const rootRel = await this.rootRel();
    const isChapter = !!rootRel && rootRel !== norm;
    const text = norm === this.currentRel ? this.currentContent : await this.readOptional(norm);
    const styleId = text ? getSectionStyleId(text) : null;
    return { isChapter, styleId };
  }

  private async list(dir: string): Promise<Array<{ name: string; rel: string; kind: 'dir' | 'file' }>> {
    const items = await this.fs.readDir(dir);
    const out: Array<{ name: string; rel: string; kind: 'dir' | 'file' }> = [];
    for (const item of items) {
      const kind = entryKind(item.name);
      if (kind === 'skip') continue;
      const rel = dir ? `${dir}/${item.name}` : item.name;
      if (kind === 'file') {
        out.push({ name: item.name, rel, kind: 'file' });
        continue;
      }
      try {
        await this.fs.readDir(rel);
        out.push({ name: item.name, rel, kind: 'dir' });
      } catch {
        /* not a folder, and not a file we can open */
      }
    }
    return out;
  }

  private async collectFiles(dir: string, depth = 0): Promise<string[]> {
    if (depth > 5) return [];
    const out: string[] = [];
    for (const item of await this.list(dir)) {
      if (item.kind === 'dir') out.push(...await this.collectFiles(item.rel, depth + 1));
      else out.push(item.rel);
    }
    return out;
  }

  private async buildTree(dir: string, depth = 0): Promise<TreeEntry[]> {
    if (depth > 5) return [];
    const result: TreeEntry[] = [];
    for (const item of await this.list(dir)) {
      if (item.kind === 'dir') {
        result.push({
          name: item.name,
          path: item.rel,
          isDir: true,
          children: await this.buildTree(item.rel, depth + 1),
        });
      } else {
        result.push({ name: item.name, path: item.rel, isDir: false });
      }
    }
    result.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return result;
  }
}
