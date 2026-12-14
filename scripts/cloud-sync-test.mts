/**
 * Cloud / Dropbox sync conflict detection, diffing, Mac resolution, and iPad
 * foreground sync guard tests.
 *
 * Run: npx tsx scripts/cloud-sync-test.mts
 */

import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  computeLineDiff,
  conflictVersionName,
  parseCloudConflict,
  scanCloudConflicts,
} from '../src/shared/cloudConflicts.ts';
import { isIgnoredWatchPath, normalizeWatchRoot } from '../src/shared/watchIgnore.ts';
import {
  listProjectCloudConflicts,
  readProjectCloudConflict,
  resolveProjectCloudConflict,
} from '../src/main/cloudSync.ts';
import { IpadProject, type HostMessage } from '../src/ipad/session.ts';
import type { DirItem, ProjectFs } from '../src/ipad/projectFs.ts';

// ── 1. Conflict filename parsing (Dropbox EN/DE, Syncthing, OneDrive) ───────
{
  const en = parseCloudConflict("chapters/01-intro (Rene's conflicted copy 2026-12-14).typ");
  assert.ok(en);
  assert.equal(en.originalRel, 'chapters/01-intro.typ');
  assert.equal(en.deviceHint, 'Rene');
  assert.equal(en.dateHint, '2026-12-14');
  assert.equal(en.provider, 'dropbox');

  const de = parseCloudConflict('chapters/01-intro (In Konflikt stehende Kopie von Renes iPad 2026-12-14).typ');
  assert.ok(de);
  assert.equal(de.originalRel, 'chapters/01-intro.typ');
  assert.equal(de.deviceHint, 'Renes iPad');
  assert.equal(de.dateHint, '2026-12-14');
  assert.equal(de.provider, 'dropbox');

  const deNoDevice = parseCloudConflict('main (In Konflikt stehende Kopie 2026-12-14 (2)).typ');
  assert.ok(deNoDevice);
  assert.equal(deNoDevice.originalRel, 'main.typ');
  assert.equal(deNoDevice.dateHint, '2026-12-14');

  const sync = parseCloudConflict('chapters/02.sync-conflict-20261214-182011-ABCD123.typ');
  assert.ok(sync);
  assert.equal(sync.originalRel, 'chapters/02.typ');
  assert.equal(sync.dateHint, '2026-12-14');
  assert.equal(sync.provider, 'syncthing');

  const od = parseCloudConflict('notes/todo-MacBook-conflict.md');
  assert.ok(od);
  assert.equal(od.originalRel, 'notes/todo.md');
  assert.equal(od.provider, 'onedrive');

  // Must ignore normal files, hidden/lock files, and versions/
  assert.equal(parseCloudConflict('chapters/01-intro.typ'), null);
  assert.equal(parseCloudConflict(".01-intro.typ.lock (Rene's conflicted copy 2026-12-14)"), null);
  assert.equal(parseCloudConflict("versions/chapters/01.typ/alt (Rene's conflicted copy 2026-12-14).typ"), null);

  const list = scanCloudConflicts([
    'chapters/01-intro.typ',
    "chapters/01-intro (Rene's conflicted copy 2026-12-14).typ",
    'chapters/01-intro (In Konflikt stehende Kopie von iPad 2026-12-15).typ',
  ]);
  assert.equal(list.length, 2);
  assert.equal(list[0].dateHint, '2026-12-15', 'newest conflict first');
  assert.equal(conflictVersionName(list[0]), 'Konflikt_iPad_2026_12_15');
}

// ── 2. Line diff with collapsed context hunks ───────────────────────────────
{
  const same = computeLineDiff('a\nb\nc', 'a\nb\nc');
  assert.equal(same.identical, true);
  assert.equal(same.hunks.length, 0);

  const left = Array.from({ length: 14 }, (_, i) => `Zeile ${i + 1}`).join('\n');
  const right = left.replace('Zeile 8', 'Zeile 8 (iPad)\nZeile 8b (neu)');
  const diff = computeLineDiff(left, right, 2);
  assert.equal(diff.identical, false);
  assert.equal(diff.removed, 1);
  assert.equal(diff.added, 2);
  assert.equal(diff.hunks.length, 1);
  assert.ok(diff.hunks[0].collapsedBefore > 0, 'leading unchanged lines collapsed');
}

// ── 3. watchIgnore ignores Dropbox conflicted lock files ────────────────────
{
  const root = normalizeWatchRoot('/Users/test/Dropbox/Projekt');
  assert.equal(
    isIgnoredWatchPath(root, "/Users/test/Dropbox/Projekt/chapters/.01.typ.lock (Rene's conflicted copy 2026-12-14)"),
    true,
  );
  assert.equal(
    isIgnoredWatchPath(root, "/Users/test/Dropbox/Projekt/chapters/01 (Rene's conflicted copy 2026-12-14).typ"),
    false,
    'real chapter conflict copies MUST still trigger watcher so banner updates',
  );
}

// ── 4. Mac cloudSync list/read/resolve with automatic version archiving ─────
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-cloud-sync-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'chapters'), { recursive: true });
    const origRel = 'chapters/01.typ';
    const c1Rel = 'chapters/01 (In Konflikt stehende Kopie von iPad 2026-12-14).typ';
    const c2Rel = "chapters/01 (Mac's conflicted copy 2026-12-13).typ";
    fs.writeFileSync(path.join(tmpDir, origRel), '= Kapitel 1\n\nMac Text.\n', 'utf-8');
    fs.writeFileSync(path.join(tmpDir, c1Rel), '= Kapitel 1\n\niPad Text.\n', 'utf-8');
    fs.writeFileSync(path.join(tmpDir, c2Rel), '= Kapitel 1\n\nAlter Text.\n', 'utf-8');

    const conflicts = listProjectCloudConflicts(tmpDir);
    assert.equal(conflicts.length, 2);
    assert.equal(conflicts[0].originalExists, true);

    const detail = readProjectCloudConflict(tmpDir, c1Rel);
    assert.ok(detail);
    assert.equal(detail.originalContent, '= Kapitel 1\n\nMac Text.\n');
    assert.equal(detail.conflictContent, '= Kapitel 1\n\niPad Text.\n');

    // Keep original (archives c2 as version and removes conflict file)
    const keepRes = resolveProjectCloudConflict(tmpDir, {
      conflictRel: c2Rel,
      action: 'keep-original',
      saveBackupVersion: true,
    });
    assert.equal(keepRes.ok, true);
    assert.ok(keepRes.archivedVersionRel?.startsWith('versions/chapters/01.typ/'));
    assert.equal(fs.existsSync(path.join(tmpDir, c2Rel)), false);
    assert.equal(fs.readFileSync(path.join(tmpDir, keepRes.archivedVersionRel!), 'utf-8'), '= Kapitel 1\n\nAlter Text.\n');

    // Use conflict (archives original first, replaces 01.typ with iPad text, deletes c1)
    const useRes = resolveProjectCloudConflict(tmpDir, {
      conflictRel: c1Rel,
      action: 'use-conflict',
      saveBackupVersion: true,
    });
    assert.equal(useRes.ok, true);
    assert.ok(useRes.archivedVersionRel?.startsWith('versions/chapters/01.typ/Vor_'));
    assert.equal(fs.existsSync(path.join(tmpDir, c1Rel)), false);
    assert.equal(fs.readFileSync(path.join(tmpDir, origRel), 'utf-8'), '= Kapitel 1\n\niPad Text.\n');
    assert.equal(fs.readFileSync(path.join(tmpDir, useRes.archivedVersionRel!), 'utf-8'), '= Kapitel 1\n\nMac Text.\n');
    assert.equal(listProjectCloudConflicts(tmpDir).length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// ── 5. iPad foreground sync reload, conflict guard & conflict resolver ──────
function memFs(initial: Record<string, string>): ProjectFs & { text: Map<string, string> } {
  const text = new Map(Object.entries(initial));
  const dirs = new Set<string>(['']);
  const ensureDir = (p: string) => {
    if (!p) return;
    const parts = p.split('/');
    for (let i = 1; i <= parts.length; i++) dirs.add(parts.slice(0, i).join('/'));
  };
  for (const k of text.keys()) ensureDir(k.split('/').slice(0, -1).join('/'));
  return {
    text,
    async readText(p) {
      const v = text.get(p);
      if (v === undefined) throw new Error(`missing ${p}`);
      return v;
    },
    async writeText(p, c) {
      ensureDir(p.split('/').slice(0, -1).join('/'));
      text.set(p, c);
    },
    async writeBytes(p) {
      text.set(p, 'bin');
    },
    async readBytes() {
      return new Uint8Array();
    },
    async readDir(p) {
      const prefix = p ? `${p}/` : '';
      const seen = new Set<string>();
      const out: DirItem[] = [];
      for (const d of dirs) {
        if (d === p || !d.startsWith(prefix)) continue;
        const rest = d.slice(prefix.length);
        if (rest.includes('/')) continue;
        seen.add(rest);
        out.push({ name: rest, path: d, isDir: true });
      }
      for (const f of text.keys()) {
        if (!f.startsWith(prefix)) continue;
        const rest = f.slice(prefix.length);
        if (!rest || rest.includes('/') || seen.has(rest)) continue;
        out.push({ name: rest, path: f, isDir: false });
      }
      return out;
    },
    async mkdir(p) { ensureDir(p); },
    async exists(p) { return text.has(p) || dirs.has(p); },
    async remove(p) { text.delete(p); },
    async removeDir(p) {
      for (const k of [...text.keys()]) if (k === p || k.startsWith(`${p}/`)) text.delete(k);
    },
  };
}

{
  const files = memFs({
    'chapters/01.typ': '= Kapitel\n\nStand 1.\n',
    'chapters/01 (In Konflikt stehende Kopie von Mac 2026-12-14).typ': '= Kapitel\n\nMac Konflikt.\n',
    'style.typ': '#set text(size: 11pt)\n',
    "style (Mac's conflicted copy 2026-12-14).typ": '#set text(size: 12pt)\n',
  });
  const events: HostMessage[] = [];
  const proj = new IpadProject(files, (m) => events.push(m));
  await proj.activate('DropboxProjekt', 'chapters/01.typ');

  // Case A: Mac synced a newer version while iPad was clean -> auto-reload!
  files.text.set('chapters/01.typ', '= Kapitel\n\nStand 2 vom Mac.\n');
  const statusA = await proj.checkExternalSync();
  assert.equal(statusA, 'reloaded');
  assert.equal(proj.currentContent, '= Kapitel\n\nStand 2 vom Mac.\n');

  // Case B: Both iPad local buffer and Mac disk diverged -> emits syncConflict!
  proj.currentContent = '= Kapitel\n\nLokale iPad-Aenderung.\n';
  files.text.set('chapters/01.typ', '= Kapitel\n\nGleichzeitige Mac-Aenderung.\n');
  const statusB = await proj.checkExternalSync();
  assert.equal(statusB, 'conflict');
  assert.equal(events.at(-1)?.type, 'syncConflict');

  // Resolve live conflict with save-both: keeps local on disk, archives Mac text in versions/
  const liveRes = await proj.resolveLiveConflict({
    action: 'save-both',
    diskContent: '= Kapitel\n\nGleichzeitige Mac-Aenderung.\n',
  });
  assert.equal(liveRes.ok, true);
  assert.ok(liveRes.archivedVersionRel?.startsWith('versions/chapters/01.typ/Extern_Sync_'));
  assert.equal(files.text.get('chapters/01.typ'), '= Kapitel\n\nLokale iPad-Aenderung.\n');
  assert.equal(files.text.get(liveRes.archivedVersionRel!), '= Kapitel\n\nGleichzeitige Mac-Aenderung.\n');

  // Dropbox conflict copy detection + style.typ protection on iPad
  const ipadConflicts = await proj.listCloudConflicts();
  assert.equal(ipadConflicts.length, 2);

  const styleRefused = await proj.resolveCloudConflict({
    conflictRel: "style (Mac's conflicted copy 2026-12-14).typ",
    action: 'use-conflict',
  });
  assert.equal(styleRefused.ok, false, 'iPad refuses overwriting style.typ with conflict copy');

  const styleArchived = await proj.resolveCloudConflict({
    conflictRel: "style (Mac's conflicted copy 2026-12-14).typ",
    action: 'save-as-version',
  });
  assert.equal(styleArchived.ok, true);
  assert.equal(files.text.has("style (Mac's conflicted copy 2026-12-14).typ"), false);
}

console.log('cloud-sync-test: ok');
