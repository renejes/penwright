/**
 * A `#table(...)`'s own parameters, and what has to happen to them when the
 * table's shape changes.
 *
 * Shared because two callers need the same knowledge and must not drift: the
 * EDITOR adjusts them the moment the user adds or removes a column (it is the
 * only place that knows WHERE), and the SERIALIZER reconciles them from the
 * count alone as a safety net for every other way a table can change shape —
 * an AI edit, a paste, an undo.
 *
 * Pure: no fs, no Electron, no TipTap.
 */

import { isTypstDictLiteral, parseMacroCall, splitTypstList } from './macroCall';

/**
 * Typst's per-COLUMN table parameters. Each accepts an array applied column by
 * column that **cycles** when it is shorter than the table — measured, not
 * assumed: `align: (left, right)` on three columns renders pixel-identically to
 * `align: (left, right, left)`.
 *
 * That cycling is why they have to move with `columns:`. Adding a column and
 * rewriting only the count leaves every one of these one entry short, and the
 * new column silently inherits column 1's styling — no error, no warning, just a
 * plausible-looking wrong table. 17 of the 27 corpus tables carry `align:`,
 * 16 `fill:`, 11 `inset:`, 9 `stroke:`.
 *
 * Gutters are deliberately absent: `column-gutter` is per GAP, so its correct
 * length is n−1 and it needs a different rule. Row-shaped parameters (`rows:`,
 * `row-gutter:`) are absent for a simpler reason — measured over the corpus,
 * not one of the 27 real tables uses them.
 */
export const PER_COLUMN_PARAMS = ['align', 'fill', 'stroke', 'inset'];

/** Typst's own default track size, so a new column starts neutral. */
const NEW_COLUMN_WIDTH = 'auto';

interface ParamArg {
  name: string;
  /** Offsets into `params`, not into the wrapper used to parse it. */
  start: number;
  end: number;
  raw: string;
}

/** The `#t(` we wrap `params` in so the macro-call parser can read it. */
const WRAP = 3;

function readParams(params: string): { args: ParamArg[]; declared: number | null } | null {
  const parsed = parseMacroCall(`#t(${params})`);
  if (!parsed) return null;
  const args: ParamArg[] = [];
  for (const a of parsed.args) {
    if (a.name === null) continue;
    args.push({ name: a.name, start: a.start - WRAP, end: a.end - WRAP, raw: a.raw.trim() });
  }
  const columns = args.find(a => a.name === 'columns');
  if (!columns) return null;
  const declared = /^\d+$/.test(columns.raw)
    ? Number(columns.raw)
    : (tupleItems(columns.raw)?.length ?? null);
  return { args, declared };
}

/**
 * The elements of a literal ARRAY, or null when it is an expression or a
 * DICTIONARY.
 *
 * The dictionary case is the one that bites: `inset: (x: 8pt, y: 4pt)` splits
 * into two entries and looks exactly like a two-column array. Resizing it
 * duplicates a key, and Typst then refuses the whole document — the user adds a
 * column through the gear menu and their document stops compiling.
 */
function tupleItems(raw: string): string[] | null {
  if (isTypstDictLiteral(raw)) return null;
  const parts = splitTypstList(raw);
  return parts ? parts.map(p => raw.slice(p.start, p.end).trim()) : null;
}

function tupleText(items: string[]): string {
  // Typst needs the trailing comma to tell a one-element tuple from a
  // parenthesised expression.
  return items.length === 1 ? `(${items[0]},)` : `(${items.join(', ')})`;
}

/** Applies edits back to front, so an earlier one cannot move a later one. */
function applyEdits(params: string, edits: { start: number; end: number; text: string }[]): string {
  let out = params;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

/**
 * Rewrites the parameters for a column added at `index`, or removed from it.
 *
 * This is the position-aware path, and the only one that can be right about a
 * column added in the MIDDLE: a count-based reconciliation can only ever append
 * or truncate, which shifts every entry after the insertion point.
 *
 * An array is only touched when its length matches the count the source
 * declared. That is the evidence the author enumerated every column; an array of
 * another length means they were relying on the cycling, and rewriting it would
 * overrule a decision they had already made.
 *
 * An inserted column copies the entry it was added NEXT TO, so it looks like its
 * neighbour; `columns:` alone gets `auto`, because a width is the one thing a
 * new column should not inherit.
 *
 * Returns `params` unchanged when there is nothing to do or nothing it can
 * safely read.
 */
export function shiftTableColumn(
  params: string,
  op: 'insert' | 'remove',
  index: number,
): string {
  const read = readParams(params);
  if (!read || read.declared === null) return params;
  const { args, declared } = read;
  if (index < 0 || index > declared) return params;
  if (op === 'remove' && (declared <= 1 || index >= declared)) return params;

  const edits: { start: number; end: number; text: string }[] = [];

  for (const arg of args) {
    const isColumns = arg.name === 'columns';
    if (!isColumns && !PER_COLUMN_PARAMS.includes(arg.name)) continue;

    if (isColumns && /^\d+$/.test(arg.raw)) {
      edits.push({
        start: arg.start,
        end: arg.end,
        text: String(op === 'insert' ? declared + 1 : declared - 1),
      });
      continue;
    }

    const items = tupleItems(arg.raw);
    if (!items || items.length !== declared) continue;   // an expression, a dict, or the author's own cycling

    const next = [...items];
    if (op === 'insert') {
      // A new width is neutral; a new style copies the column it was added beside.
      next.splice(index, 0, isColumns ? NEW_COLUMN_WIDTH : (items[Math.max(0, index - 1)] ?? items[0]));
    } else {
      next.splice(index, 1);
    }
    edits.push({ start: arg.start, end: arg.end, text: tupleText(next) });
  }

  return applyEdits(params, edits);
}

/**
 * Makes the parameters agree with `numCols` from the COUNT alone.
 *
 * The safety net, not the main path: it runs on every serialization and catches
 * a shape change that did not come through the table UI. It can only append or
 * truncate, so a column added in the middle shifts the entries after it — which
 * is exactly why `shiftTableColumn` exists and the editor calls it.
 *
 * When the count already agrees — every edit that does not change the shape, and
 * every edit the UI already handled — the text is returned unchanged and the
 * round trip stays byte-exact.
 */
export function reconcileTableParams(params: string, numCols: number): string {
  const read = readParams(params);
  if (!read || read.declared === null) return params;
  const { args, declared } = read;
  if (declared === numCols) return params;

  const edits: { start: number; end: number; text: string }[] = [];

  for (const arg of args) {
    const isColumns = arg.name === 'columns';
    if (!isColumns && !PER_COLUMN_PARAMS.includes(arg.name)) continue;

    if (isColumns && /^\d+$/.test(arg.raw)) {
      edits.push({ start: arg.start, end: arg.end, text: String(numCols) });
      continue;
    }

    const items = tupleItems(arg.raw);
    if (!items || items.length !== declared) continue;

    const next = [...items];
    // Growing repeats the last entry (a width gets `auto`); the existing columns
    // keep their own, which the compiler confirms is pixel-invisible.
    while (next.length < numCols) next.push(isColumns ? NEW_COLUMN_WIDTH : (next[next.length - 1] ?? NEW_COLUMN_WIDTH));
    next.length = numCols;
    edits.push({ start: arg.start, end: arg.end, text: tupleText(next) });
  }

  return applyEdits(params, edits);
}

/** Classic academic three-rule ("booktabs") stroke function for Typst tables. */
export const BOOKTABS_STROKE =
  '(x, y) => (top: if y == 0 { 1pt } else { 0pt }, bottom: if y == 0 { 0.5pt } else { 0pt })';

function expandTuple(raw: string | undefined, numCols: number, fallback: string): string[] {
  if (!raw) return Array(numCols).fill(fallback);
  if (/^\d+$/.test(raw)) return Array(numCols).fill(fallback);
  const items = tupleItems(raw);
  if (items && items.length > 0) {
    const out: string[] = [];
    for (let i = 0; i < numCols; i++) out.push(items[i % items.length]);
    return out;
  }
  return Array(numCols).fill(raw);
}

function upsertNamedParam(params: string, numCols: number, name: string, value: string | null): string {
  const base = params.trim() || `columns: ${numCols}`;
  const parsed = parseMacroCall(`#t(${base})`);
  if (!parsed) return base;
  const existing = parsed.args.find((a) => a.name === name);

  if (value === null) {
    if (!existing) return base;
    const kept = parsed.args
      .filter((a) => a.name !== name)
      .map((a) => (a.name ? `${a.name}: ${a.raw.trim()}` : a.raw.trim()));
    return kept.join(', ');
  }

  if (existing) {
    const start = existing.start - WRAP;
    const end = existing.end - WRAP;
    return base.slice(0, start) + value + base.slice(end);
  }
  return `${base}, ${name}: ${value}`;
}

export interface TableColumnMeta {
  widths: string[];
  aligns: string[];
  booktabs: boolean;
}

/** Read current per-column widths, alignments, and booktabs stroke state. */
export function getTableColumnMeta(params: string, numCols: number): TableColumnMeta {
  const cols = Math.max(1, numCols);
  const read = params.trim() ? readParams(params) : null;
  const colArg = read?.args.find((a) => a.name === 'columns');
  const alignArg = read?.args.find((a) => a.name === 'align');
  const strokeArg = read?.args.find((a) => a.name === 'stroke');

  const widths = expandTuple(colArg?.raw, cols, 'auto');
  const aligns = expandTuple(alignArg?.raw, cols, 'left').map((a) => {
    if (/\bright\b/.test(a)) return 'right';
    if (/\bcenter\b/.test(a)) return 'center';
    return 'left';
  });
  const booktabs = !!strokeArg && /y\s*==\s*0/.test(strokeArg.raw) && /top\s*:/.test(strokeArg.raw);
  return { widths, aligns, booktabs };
}

/** Set horizontal alignment (`left` | `center` | `right`) for one column. */
export function setTableColumnAlign(
  params: string,
  colIndex: number,
  numCols: number,
  align: 'left' | 'center' | 'right',
): string {
  const cols = Math.max(1, numCols);
  if (colIndex < 0 || colIndex >= cols) return params;
  const meta = getTableColumnMeta(params, cols);
  const next = [...meta.aligns];
  next[colIndex] = align;
  const allSame = next.every((v) => v === next[0]);
  return upsertNamedParam(params, cols, 'align', allSame ? next[0] : tupleText(next));
}

/** Set Typst track width (e.g. `auto`, `1fr`, `2fr`, `30%`) for one column. */
export function setTableColumnWidth(
  params: string,
  colIndex: number,
  numCols: number,
  width: string,
): string {
  const cols = Math.max(1, numCols);
  const clean = width.trim();
  if (colIndex < 0 || colIndex >= cols || !clean) return params;
  const meta = getTableColumnMeta(params, cols);
  const next = [...meta.widths];
  next[colIndex] = clean;
  const allAuto = next.every((v) => v === 'auto');
  return upsertNamedParam(params, cols, 'columns', allAuto ? String(cols) : tupleText(next));
}

/** Toggle academic booktabs horizontal-only rules on the table. */
export function setTableBooktabs(params: string, numCols: number, enabled: boolean): string {
  return upsertNamedParam(params, Math.max(1, numCols), 'stroke', enabled ? BOOKTABS_STROKE : null);
}
