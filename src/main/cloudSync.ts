/**
 * Mac-side Cloud / Dropbox conflict scanner and resolver.
 *
 * Scans the open project for cloud-sync conflict copies (Dropbox DE/EN,
 * Nextcloud, Syncthing, OneDrive), reads both sides safely, and resolves
 * conflicts with atomic writes and automatic chapter-version archiving so
 * neither device's work is ever lost.
 */

import * as fs from 'fs';
import * as path from 'path';
import { versionFileRel } from '../shared/chapterVersions';
import {
  conflictVersionName,
  parseCloudConflict,
  scanCloudConflicts,
  type CloudConflictInfo,
} from '../shared/cloudConflicts';
import { noteDeleted, writeFileAtomic } from '../shared/fileWrite';
import { isPathWithin } from './pathSecurity';

const SKIP_DIRS = new Set([
  '.git',
  '.penwright',
  'penwright',
  'versions',
  'node_modules',
  'dist',
  'build',
  'assets',
  'sources',
]);

export interface CloudConflictEntry extends CloudConflictInfo {
  originalExists: boolean;
}

export interface CloudConflictDetail {
  info: CloudConflictEntry;
  originalContent: string;
  conflictContent: string;
}

export type CloudConflictAction = 'keep-original' | 'use-conflict' | 'save-as-version';

export interface ResolveCloudConflictResult {
  ok: boolean;
  archivedVersionRel?: string;
  updatedOriginalAbs?: string;
  updatedOriginalContent?: string;
  error?: string;
}

function walkProjectRels(rootDir: string, relPrefix = '', depth = 0): string[] {
  if (depth > 6) return [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(path.join(rootDir, relPrefix), { withFileTypes: true });
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const entry of entries) {
    if (!entry.name || entry.name.startsWith('.')) continue;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const next = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      out.push(...walkProjectRels(rootDir, next, depth + 1));
    } else {
      out.push(relPrefix ? `${relPrefix}/${entry.name}` : entry.name);
    }
  }
  return out;
}

export function listProjectCloudConflicts(projectDir: string): CloudConflictEntry[] {
  const rels = walkProjectRels(projectDir);
  return scanCloudConflicts(rels).map((info) => ({
    ...info,
    originalExists: fs.existsSync(path.join(projectDir, info.originalRel)),
  }));
}

export function readProjectCloudConflict(
  projectDir: string,
  conflictRel: string,
  liveBuffer?: { absPath: string; content: string } | null,
): CloudConflictDetail | null {
  const parsed = parseCloudConflict(conflictRel);
  if (!parsed) return null;

  const conflictAbs = path.resolve(projectDir, parsed.conflictRel);
  const originalAbs = path.resolve(projectDir, parsed.originalRel);
  if (!isPathWithin(conflictAbs, projectDir) || !isPathWithin(originalAbs, projectDir)) {
    return null;
  }
  if (!fs.existsSync(conflictAbs)) return null;

  let conflictContent: string;
  try {
    conflictContent = fs.readFileSync(conflictAbs, 'utf-8');
  } catch {
    return null;
  }

  let originalContent = '';
  const originalExists = fs.existsSync(originalAbs);
  if (liveBuffer && path.resolve(liveBuffer.absPath) === originalAbs) {
    originalContent = liveBuffer.content;
  } else if (originalExists) {
    try {
      originalContent = fs.readFileSync(originalAbs, 'utf-8');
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

/**
 * Picks a collision-free chapter-version path under `versions/<sourceRel>/`
 * and writes `content` atomically. Returns the created relative path, or null
 * for non-`.typ` files.
 */
function archiveAsChapterVersion(
  projectDir: string,
  sourceRel: string,
  baseName: string,
  content: string,
): string | undefined {
  if (!sourceRel.toLowerCase().endsWith('.typ')) return undefined;
  let candidate = baseName;
  let rel = versionFileRel(sourceRel, candidate);
  let suffix = 2;
  while (rel && fs.existsSync(path.resolve(projectDir, rel)) && suffix < 100) {
    candidate = `${baseName}_${suffix}`;
    rel = versionFileRel(sourceRel, candidate);
    suffix += 1;
  }
  if (!rel) return undefined;
  const abs = path.resolve(projectDir, rel);
  if (!isPathWithin(abs, projectDir)) return undefined;
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  writeFileAtomic(abs, content);
  return rel;
}

export function resolveProjectCloudConflict(
  projectDir: string,
  opts: {
    conflictRel: string;
    action: CloudConflictAction;
    saveBackupVersion?: boolean;
  },
  liveBuffer?: { absPath: string; content: string } | null,
): ResolveCloudConflictResult {
  const detail = readProjectCloudConflict(projectDir, opts.conflictRel, liveBuffer);
  if (!detail) {
    return { ok: false, error: 'Konfliktkopie nicht gefunden.' };
  }

  const conflictAbs = path.resolve(projectDir, detail.info.conflictRel);
  const originalAbs = path.resolve(projectDir, detail.info.originalRel);
  const versionBase = conflictVersionName(detail.info);

  try {
    if (opts.action === 'save-as-version') {
      const archived = archiveAsChapterVersion(
        projectDir,
        detail.info.originalRel,
        versionBase,
        detail.conflictContent,
      );
      noteDeleted(conflictAbs);
      fs.unlinkSync(conflictAbs);
      return { ok: true, archivedVersionRel: archived };
    }

    if (opts.action === 'keep-original') {
      const archived = opts.saveBackupVersion !== false
        ? archiveAsChapterVersion(
            projectDir,
            detail.info.originalRel,
            versionBase,
            detail.conflictContent,
          )
        : undefined;
      noteDeleted(conflictAbs);
      fs.unlinkSync(conflictAbs);
      return { ok: true, archivedVersionRel: archived };
    }

    // action === 'use-conflict'
    const archived = detail.info.originalExists && opts.saveBackupVersion !== false
      ? archiveAsChapterVersion(
          projectDir,
          detail.info.originalRel,
          `Vor_${versionBase}`,
          detail.originalContent,
        )
      : undefined;
    fs.mkdirSync(path.dirname(originalAbs), { recursive: true });
    writeFileAtomic(originalAbs, detail.conflictContent);
    noteDeleted(conflictAbs);
    fs.unlinkSync(conflictAbs);
    return {
      ok: true,
      archivedVersionRel: archived,
      updatedOriginalAbs: originalAbs,
      updatedOriginalContent: detail.conflictContent,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function archiveLiveConflictVersion(
  projectDir: string,
  relPath: string,
  prefix: string,
  content: string,
): string | undefined {
  const now = new Date();
  const stamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  return archiveAsChapterVersion(projectDir, relPath, `${prefix}_${stamp}`, content);
}
