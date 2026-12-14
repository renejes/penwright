/**
 * iPad in-process Typst live-preview compiler bridge.
 *
 * Mirrors the open project's files into the Rust `TypstEngine` state via Tauri
 * commands and triggers serialized, debounced in-process PDF compiles. All
 * compilation stays offline (bundled OFL fonts + bundled `@preview` packages).
 */

import { invoke } from '@tauri-apps/api/core';
import type { ProjectFs } from './projectFs';
import { bytesToBase64, type HostMessage } from './session';

export interface TypstFilePayload {
  rel: string;
  text?: string;
  base64?: string;
}

export interface TypstCompileResponse {
  ok: boolean;
  pdfBase64?: string | null;
  error?: string | null;
  warnings: string[];
  pageCount: number;
  elapsedMs: number;
}

export interface TypstNativeBridge {
  syncFiles(files: TypstFilePayload[]): Promise<number>;
  updateFile(rel: string, payload: { text?: string; base64?: string }): Promise<void>;
  removeFile(rel: string): Promise<void>;
  clearFiles(): Promise<void>;
  compile(rootRel: string): Promise<TypstCompileResponse>;
}

/** Default bridge talking to `src-tauri/src/lib.rs` Tauri commands. */
export const tauriTypstBridge: TypstNativeBridge = {
  syncFiles: (files) => invoke<number>('typst_sync_files', { files }),
  updateFile: (rel, payload) =>
    invoke<void>('typst_update_file', {
      rel,
      text: payload.text ?? null,
      base64: payload.base64 ?? null,
    }),
  removeFile: (rel) => invoke<void>('typst_remove_file', { rel }),
  clearFiles: () => invoke<void>('typst_clear_files'),
  compile: (rootRel) => invoke<TypstCompileResponse>('typst_compile', { rootRel }),
};

const SKIP_DIRS = new Set([
  '.git',
  '.penwright',
  'penwright',
  'versions',
  'sources',
  'comments',
  'node_modules',
  'dist',
  'build',
]);

const TEXT_EXTS = new Set([
  'typ',
  'typst',
  'bib',
  'csl',
  'json',
  'yaml',
  'yml',
  'toml',
  'csv',
  'tsv',
  'txt',
  'md',
  'mdx',
  'xml',
  'svg',
]);

const BINARY_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'ttf',
  'otf',
  'woff',
  'woff2',
]);

/** Allow embedded figure PDFs inside asset folders, never top-level export PDFs. */
const PDF_ASSET_DIR = /^(assets|images|figures|img|media)\//i;
/** Keep individual binary mirror payloads bounded so iPad RAM stays healthy. */
const MAX_BINARY_BYTES = 10 * 1024 * 1024;
/** Debounce delay for live typing compiles on iPad (gentler than desktop 300 ms). */
export const IPAD_COMPILE_DEBOUNCE_MS = 450;

function extOf(rel: string): string {
  const dot = rel.lastIndexOf('.');
  return dot >= 0 ? rel.slice(dot + 1).toLowerCase() : '';
}

export function isMirrorableTextRel(rel: string): boolean {
  return TEXT_EXTS.has(extOf(rel));
}

export function isMirrorableBinaryRel(rel: string): boolean {
  const ext = extOf(rel);
  if (BINARY_EXTS.has(ext)) return true;
  if (ext === 'pdf' && PDF_ASSET_DIR.test(rel)) return true;
  return false;
}

/**
 * Walks the active project via `ProjectFs` and builds the file snapshot for
 * `typst_sync_files`. Always includes `style.typ` and `main.typ` when present,
 * and substitutes `liveOverride` for the currently edited chapter so unsaved
 * keystrokes compile immediately.
 */
export async function collectProjectSnapshot(
  fs: ProjectFs,
  liveOverride?: { rel: string; content: string } | null,
): Promise<TypstFilePayload[]> {
  const rels = new Set<string>();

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
      if (SKIP_DIRS.has(item.name)) continue;
      const rel = dir ? `${dir}/${item.name}` : item.name;
      const hasKnownExt = isMirrorableTextRel(rel) || isMirrorableBinaryRel(rel);
      const isDir = item.isDir === true || (!hasKnownExt && !item.name.includes('.'));
      if (isDir) {
        await walk(rel, depth + 1);
      } else if (hasKnownExt) {
        rels.add(rel);
      }
    }
  }

  await walk('', 0);

  // Ensure root files that iOS File Provider directory listings sometimes hide
  // (e.g. synced placeholders) are checked explicitly.
  for (const rootCandidate of ['main.typ', 'document.typ', 'index.typ', 'style.typ', 'references.bib', 'zotero.bib']) {
    if (!rels.has(rootCandidate)) {
      if (await fs.exists(rootCandidate).catch(() => false)) {
        rels.add(rootCandidate);
      }
    }
  }
  if (liveOverride?.rel) rels.add(liveOverride.rel);

  const payloads: TypstFilePayload[] = [];
  for (const rel of [...rels].sort()) {
    if (liveOverride && rel === liveOverride.rel) {
      payloads.push({ rel, text: liveOverride.content });
      continue;
    }
    if (isMirrorableTextRel(rel)) {
      try {
        const text = await fs.readText(rel);
        payloads.push({ rel, text });
      } catch {
        /* skip unreadable file */
      }
    } else if (isMirrorableBinaryRel(rel)) {
      try {
        const bytes = await fs.readBytes(rel);
        if (bytes.byteLength <= MAX_BINARY_BYTES) {
          payloads.push({ rel, base64: bytesToBase64(bytes) });
        }
      } catch {
        /* skip unreadable binary */
      }
    }
  }
  return payloads;
}

export interface LiveCompileSource {
  getFs(): ProjectFs;
  getLiveOverride(): { rel: string; content: string } | null;
  resolveCompileRoot(): Promise<string | null>;
}

/**
 * Coordinates lazy full sync, fast single-file delta updates, and serialized
 * debounced PDF compiles for the active iPad project.
 */
export class IpadLiveCompiler {
  private synced = false;
  private running = false;
  private pending = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  private lastPdfBase64: string | null = null;

  constructor(
    private readonly emit: (msg: HostMessage) => void,
    private readonly bridge: TypstNativeBridge = tauriTypstBridge,
    private readonly debounceMs = IPAD_COMPILE_DEBOUNCE_MS,
  ) {}

  get hasPdf(): boolean {
    return this.lastPdfBase64 !== null;
  }

  get cachedPdfBase64(): string | null {
    return this.lastPdfBase64;
  }

  /** Invalidates the Rust mirror and cancels pending compiles (project switch/close). */
  reset(): void {
    this.generation += 1;
    this.synced = false;
    this.pending = false;
    this.lastPdfBase64 = null;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    void this.bridge.clearFiles().catch(() => { /* ignore when outside Tauri */ });
  }

  /** Marks the full project snapshot stale (e.g. after backup restore). */
  invalidateSnapshot(): void {
    this.synced = false;
  }

  /** Pushes a single changed file into the Rust mirror if already synced. */
  async mirrorFile(rel: string, content: string | Uint8Array | null): Promise<void> {
    if (!this.synced) return;
    if (content === null) {
      await this.bridge.removeFile(rel).catch(() => {});
      return;
    }
    if (typeof content === 'string') {
      if (!isMirrorableTextRel(rel)) return;
      await this.bridge.updateFile(rel, { text: content }).catch(() => {
        this.synced = false;
      });
      return;
    }
    if (!isMirrorableBinaryRel(rel) || content.byteLength > MAX_BINARY_BYTES) return;
    await this.bridge.updateFile(rel, { base64: bytesToBase64(content) }).catch(() => {
      this.synced = false;
    });
  }

  /** Debounced compile trigger (used during live editing when preview is open & auto). */
  schedule(source: LiveCompileSource): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.compileNow(source);
    }, this.debounceMs);
  }

  /** Compiles immediately, serializing overlapping requests to at most one queued retry. */
  async compileNow(source: LiveCompileSource): Promise<TypstCompileResponse | null> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.running) {
      this.pending = true;
      return null;
    }

    const gen = this.generation;
    this.running = true;
    this.pending = false;

    try {
      const rootRel = await source.resolveCompileRoot();
      if (gen !== this.generation) return null;
      if (!rootRel) {
        this.emit({ type: 'compileError', error: 'Keine kompilierbare .typ-Datei im Projekt gefunden.' });
        return null;
      }

      if (!this.synced) {
        const snapshot = await collectProjectSnapshot(source.getFs(), source.getLiveOverride());
        if (gen !== this.generation) return null;
        await this.bridge.syncFiles(snapshot);
        if (gen !== this.generation) return null;
        this.synced = true;
      } else {
        const live = source.getLiveOverride();
        if (live && isMirrorableTextRel(live.rel)) {
          await this.bridge.updateFile(live.rel, { text: live.content });
          if (gen !== this.generation) return null;
        }
      }

      const res = await this.bridge.compile(rootRel);
      if (gen !== this.generation) return null;

      if (res.ok && res.pdfBase64) {
        this.lastPdfBase64 = res.pdfBase64;
        this.emit({ type: 'previewPdfUpdate', pdfData: res.pdfBase64 });
      } else {
        this.emit({
          type: 'compileError',
          error: res.error || 'Typst-Kompilierung fehlgeschlagen.',
        });
      }
      return res;
    } catch (err) {
      if (gen === this.generation) {
        const message = err instanceof Error ? err.message : String(err);
        this.emit({ type: 'compileError', error: message });
      }
      return null;
    } finally {
      this.running = false;
      if (this.pending && gen === this.generation) {
        this.pending = false;
        void this.compileNow(source);
      }
    }
  }
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
