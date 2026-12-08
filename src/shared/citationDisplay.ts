/**
 * Calm, prose-like display formatting for inline citations in the editor.
 * Pure & dependency-free so editor NodeViews and unit tests share one source.
 */

export interface EditorCitationEntry {
  citekey: string;
  author: string;
  title?: string;
  year: string;
}

export interface FormattedEditorCitation {
  text: string;
  resolved: boolean;
  tooltip: string;
}

function cleanAuthor(raw: string): string {
  return raw.replace(/[{}]/g, '').trim();
}

function surnameAndYear(entry: EditorCitationEntry): { name: string; year: string } {
  const author = cleanAuthor(entry.author || '');
  const first = author.split(',')[0].split('&')[0].split(' and ')[0].trim() || entry.citekey;
  const rest = author.slice(first.length);
  const multi = /\band\b|&|\bothers\b|et al\./i.test(rest);
  const name = multi ? `${first} et al.` : first;
  return { name, year: (entry.year || '').trim() };
}

/**
 * Fallback parse when an entry hasn't arrived from `.bib` yet, e.g. right after
 * inserting via autocomplete where `label` was stored as `"Müller (2024)"`.
 */
function parseFallbackLabel(label: string): { name: string; year: string } | null {
  const trimmed = label.trim();
  if (!trimmed || trimmed.startsWith('@')) return null;
  const m = trimmed.match(/^(.+?)\s*\((\d{4}[a-z]?)\)$/);
  if (m) return { name: m[1].trim(), year: m[2] };
  return null;
}

export function formatEditorCitation(opts: {
  citekey: string;
  fallbackLabel?: string;
  supplement?: string;
  form?: string;
  entries: readonly EditorCitationEntry[];
}): FormattedEditorCitation {
  const citekey = (opts.citekey || '').trim();
  const loc = (opts.supplement || '').trim();
  const form = (opts.form || '').trim();

  const entry = citekey ? opts.entries.find((e) => e.citekey === citekey) : undefined;
  const ny = entry
    ? surnameAndYear(entry)
    : parseFallbackLabel(opts.fallbackLabel || '');

  const keySuffix = form ? `@${citekey} · ${form}` : `@${citekey}`;
  const tooltip = entry
    ? [
        cleanAuthor(entry.author || ''),
        entry.year ? `(${entry.year})` : '',
        entry.title ? `— ${entry.title.replace(/[{}]/g, '').trim()}` : '',
        `\n${keySuffix}`,
      ].filter(Boolean).join(' ').replace(' \n', '\n')
    : keySuffix;

  if (!ny) {
    const base = opts.fallbackLabel?.trim() || `@${citekey}`;
    const display = base.startsWith('@') ? base : `@${citekey}`;
    const parts = [display, loc].filter(Boolean).join(', ');
    return { text: parts || `@${citekey}`, resolved: false, tooltip };
  }

  let text: string;
  if (form === 'prose') {
    const inner = [ny.year, loc].filter(Boolean).join(', ');
    text = inner ? `${ny.name} (${inner})` : ny.name;
  } else if (form === 'year') {
    const year = ny.year || citekey;
    text = loc ? `${year}, ${loc}` : year;
  } else if (form === 'author') {
    text = loc ? `${ny.name}, ${loc}` : ny.name;
  } else {
    const inner = [ny.name, ny.year, loc].filter(Boolean).join(', ');
    text = `(${inner})`;
  }

  return { text, resolved: true, tooltip };
}
