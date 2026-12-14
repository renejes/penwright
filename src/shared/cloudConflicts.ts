/**
 * Cloud-sync conflict detection and line-level diff helper.
 *
 * Shared between Mac (Electron) and iPad (Tauri). Recognises conflict copies
 * created by Dropbox (English + German + other locales), Nextcloud/OwnCloud,
 * Syncthing, and OneDrive so Penwright can surface them calmly and let the
 * user compare and resolve them without losing a single sentence.
 */

export type CloudConflictProvider = 'dropbox' | 'syncthing' | 'onedrive' | 'cloud';

export interface CloudConflictInfo {
  /** Relative path of the conflict copy inside the project (POSIX slashes). */
  conflictRel: string;
  /** Relative path of the original file it collided with. */
  originalRel: string;
  /** Best-effort device or user hint extracted from the filename. */
  deviceHint: string;
  /** Best-effort date hint (e.g. `2026-12-14`) extracted from the filename. */
  dateHint: string;
  provider: CloudConflictProvider;
}

export interface DiffLine {
  kind: 'context' | 'add' | 'remove';
  text: string;
  leftLine: number | null;
  rightLine: number | null;
}

export interface ConflictDiffHunk {
  lines: DiffLine[];
  collapsedBefore: number;
}

export interface ConflictDiffSummary {
  added: number;
  removed: number;
  hunks: ConflictDiffHunk[];
  identical: boolean;
}

const TRACKED_EXTS = new Set(['.typ', '.bib', '.md', '.mdx']);

// Dropbox EN: "01-intro (Rene's conflicted copy 2026-12-14).typ" or "... 2026-12-14 (1)).typ"
const DROPBOX_EN_RE =
  /^(.+?)\s+\((.+?)'s conflicted copy (\d{4}-\d{2}-\d{2})(?:\s+\(\d+\))?\)$/i;

// Dropbox DE: "01-intro (In Konflikt stehende Kopie von Renés iPad 2026-12-14).typ"
// (also covers "In Konflikt stehende Kopie 2026-12-14")
const DROPBOX_DE_RE =
  /^(.+?)\s+\(In Konflikt stehende Kopie(?:\s+von\s+(.+?))?\s+(\d{4}-\d{2}-\d{2})(?:\s+\(\d+\))?\)$/i;

// Generic Dropbox / Nextcloud / OwnCloud: "01-intro (conflicted copy 2026-12-14 143012).typ"
const GENERIC_CONFLICT_RE =
  /^(.+?)\s+\((?:conflicted copy|Konfliktkopie|copie en conflit|copia en conflicto)(?:\s+([^)]*?))?\)$/i;

// Syncthing: "01-intro.sync-conflict-20261214-183012-ABCDEFG"
const SYNCTHING_RE =
  /^(.+?)\.sync-conflict-(\d{4})(\d{2})(\d{2})-\d{6}-([A-Z0-9]+)$/i;

// OneDrive: "01-intro-MacBook-Pro-conflict" (conservative: requires explicit `-conflict`)
const ONEDRIVE_RE = /^(.+?)-([A-Za-z0-9_.-]+)-conflict$/i;

function normalizeRel(rel: string): string {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

/**
 * Parses a project-relative path and returns structured conflict info if the
 * file is a cloud-sync conflict copy of an editable document (`.typ`/`.bib`/`.md`).
 */
export function parseCloudConflict(rawRel: string): CloudConflictInfo | null {
  const rel = normalizeRel(rawRel);
  if (!rel) return null;
  const slash = rel.lastIndexOf('/');
  const dir = slash >= 0 ? rel.slice(0, slash) : '';
  const base = slash >= 0 ? rel.slice(slash + 1) : rel;

  // Never treat hidden/dot files, lock files, or files inside versions/ / penwright/ as user conflicts.
  if (base.startsWith('.')) return null;
  if (
    rel.startsWith('versions/')
    || rel.startsWith('penwright/')
    || rel.startsWith('.penwright/')
    || rel.startsWith('.git/')
  ) {
    return null;
  }

  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  const stem = base.slice(0, dot);
  const ext = base.slice(dot).toLowerCase();
  if (!TRACKED_EXTS.has(ext)) return null;

  const makeOriginal = (origStem: string): string => {
    const file = `${origStem.trim()}${ext}`;
    return dir ? `${dir}/${file}` : file;
  };

  let m = stem.match(DROPBOX_EN_RE);
  if (m) {
    return {
      conflictRel: rel,
      originalRel: makeOriginal(m[1]),
      deviceHint: m[2].trim(),
      dateHint: m[3],
      provider: 'dropbox',
    };
  }

  m = stem.match(DROPBOX_DE_RE);
  if (m) {
    return {
      conflictRel: rel,
      originalRel: makeOriginal(m[1]),
      deviceHint: (m[2] ?? '').trim(),
      dateHint: m[3],
      provider: 'dropbox',
    };
  }

  m = stem.match(SYNCTHING_RE);
  if (m) {
    return {
      conflictRel: rel,
      originalRel: makeOriginal(m[1]),
      deviceHint: m[5],
      dateHint: `${m[2]}-${m[3]}-${m[4]}`,
      provider: 'syncthing',
    };
  }

  m = stem.match(GENERIC_CONFLICT_RE);
  if (m) {
    const rest = (m[2] ?? '').trim();
    const dateMatch = rest.match(/\d{4}-\d{2}-\d{2}/);
    return {
      conflictRel: rel,
      originalRel: makeOriginal(m[1]),
      deviceHint: rest.replace(/\d{4}-\d{2}-\d{2}.*/, '').trim(),
      dateHint: dateMatch ? dateMatch[0] : '',
      provider: 'cloud',
    };
  }

  m = stem.match(ONEDRIVE_RE);
  if (m) {
    return {
      conflictRel: rel,
      originalRel: makeOriginal(m[1]),
      deviceHint: m[2],
      dateHint: '',
      provider: 'onedrive',
    };
  }

  return null;
}

export function isCloudConflictFile(rel: string): boolean {
  return parseCloudConflict(rel) !== null;
}

export function scanCloudConflicts(rels: string[]): CloudConflictInfo[] {
  const out: CloudConflictInfo[] = [];
  for (const rel of rels) {
    const parsed = parseCloudConflict(rel);
    if (parsed) out.push(parsed);
  }
  out.sort((a, b) =>
    a.originalRel.localeCompare(b.originalRel)
    || b.dateHint.localeCompare(a.dateHint)
    || a.conflictRel.localeCompare(b.conflictRel),
  );
  return out;
}

/** Generates a safe, human-readable chapter version name for archiving a conflict copy. */
export function conflictVersionName(info: Pick<CloudConflictInfo, 'deviceHint' | 'dateHint'>, fallbackDate = new Date()): string {
  const datePart = info.dateHint
    ? info.dateHint.replace(/-/g, '_')
    : `${fallbackDate.getFullYear()}_${String(fallbackDate.getMonth() + 1).padStart(2, '0')}_${String(fallbackDate.getDate()).padStart(2, '0')}`;
  const cleanDevice = info.deviceHint
    .replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return cleanDevice ? `Konflikt_${cleanDevice}_${datePart}` : `Konflikt_${datePart}`;
}

/**
 * Computes compact, readable diff hunks between `leftText` (current/local)
 * and `rightText` (incoming/conflict) with `contextLines` of surrounding
 * unchanged lines. Uses bounded LCS with safe fallback for huge chapters.
 */
export function computeLineDiff(
  leftText: string,
  rightText: string,
  contextLines = 2,
): ConflictDiffSummary {
  if (leftText === rightText) {
    return { added: 0, removed: 0, hunks: [], identical: true };
  }

  const a = leftText.replace(/\r\n/g, '\n').split('\n');
  const b = rightText.replace(/\r\n/g, '\n').split('\n');

  // Trim identical prefix & suffix first so large chapters with localized edits
  // stay tiny for the DP matrix.
  let prefix = 0;
  const minLen = Math.min(a.length, b.length);
  while (prefix < minLen && a[prefix] === b[prefix]) prefix++;

  let suffix = 0;
  while (
    suffix < minLen - prefix
    && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);

  const raw: DiffLine[] = [];
  for (let i = 0; i < prefix; i++) {
    raw.push({ kind: 'context', text: a[i], leftLine: i + 1, rightLine: i + 1 });
  }

  const MAX_CELLS = 400_000;
  if (midA.length * midB.length <= MAX_CELLS) {
    const n = midA.length;
    const m = midB.length;
    const dp = new Int32Array((n + 1) * (m + 1));
    const stride = m + 1;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (midA[i] === midB[j]) {
          dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
        } else {
          const down = dp[(i + 1) * stride + j];
          const right = dp[i * stride + (j + 1)];
          dp[i * stride + j] = down >= right ? down : right;
        }
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        raw.push({
          kind: 'context',
          text: midA[i],
          leftLine: prefix + i + 1,
          rightLine: prefix + j + 1,
        });
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        raw.push({ kind: 'remove', text: midA[i], leftLine: prefix + i + 1, rightLine: null });
        i++;
      } else {
        raw.push({ kind: 'add', text: midB[j], leftLine: null, rightLine: prefix + j + 1 });
        j++;
      }
    }
    while (i < n) {
      raw.push({ kind: 'remove', text: midA[i], leftLine: prefix + i + 1, rightLine: null });
      i++;
    }
    while (j < m) {
      raw.push({ kind: 'add', text: midB[j], leftLine: null, rightLine: prefix + j + 1 });
      j++;
    }
  } else {
    // Fallback for extraordinarily large divergent files: show whole changed mid-span.
    for (let i = 0; i < midA.length; i++) {
      raw.push({ kind: 'remove', text: midA[i], leftLine: prefix + i + 1, rightLine: null });
    }
    for (let j = 0; j < midB.length; j++) {
      raw.push({ kind: 'add', text: midB[j], leftLine: null, rightLine: prefix + j + 1 });
    }
  }

  for (let k = 0; k < suffix; k++) {
    const ai = a.length - suffix + k;
    const bi = b.length - suffix + k;
    raw.push({ kind: 'context', text: a[ai], leftLine: ai + 1, rightLine: bi + 1 });
  }

  // Group into hunks with `contextLines` around each changed line.
  const keep = new Uint8Array(raw.length);
  let added = 0;
  let removed = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].kind === 'add') added++;
    if (raw[i].kind === 'remove') removed++;
    if (raw[i].kind !== 'context') {
      const start = Math.max(0, i - contextLines);
      const end = Math.min(raw.length - 1, i + contextLines);
      for (let k = start; k <= end; k++) keep[k] = 1;
    }
  }

  const hunks: ConflictDiffHunk[] = [];
  let idx = 0;
  while (idx < raw.length) {
    let skipped = 0;
    while (idx < raw.length && !keep[idx]) {
      skipped++;
      idx++;
    }
    if (idx >= raw.length) break;
    const lines: DiffLine[] = [];
    while (idx < raw.length && keep[idx]) {
      lines.push(raw[idx]);
      idx++;
    }
    hunks.push({ lines, collapsedBefore: skipped });
  }

  return { added, removed, hunks, identical: false };
}
