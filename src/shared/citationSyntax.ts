/**
 * One spelling for a citation, shared by the editor and the MCP tool.
 *
 * Typst 0.15.1 has an @ shorthand only for the parenthetical form:
 * `@key` and `@key[supplement]`. Measured against the bundled compiler,
 * `@key(form: "prose")` still compiles and still renders "(Author, Year)" —
 * the parenthesised group is not a form. `prose`, `year` and `author` exist
 * only on `#cite(<key>, form: "…", supplement: […])`.
 *
 * The editor keeps all four as one citation badge. This module is the
 * translation: the node stores citekey, form and supplement; the file gets
 * the spelling Typst actually honours. A `#cite` with any other argument
 * (`style:`, `form: "full"`, a trailing content block) is not claimed, so
 * the paragraph stays a raw block.
 */

export const CITATION_FORMS = ['prose', 'year', 'author'] as const;
export type CitationForm = (typeof CITATION_FORMS)[number];

export interface CitationShape {
  citekey: string;
  /** Empty is the parenthetical `@key` form. */
  form: CitationForm | '';
  supplement: string;
}

const CITE_KEY = /^[a-zA-Z][\w:.-]*$/;

export function isCitationForm(value: string): value is CitationForm {
  return (CITATION_FORMS as readonly string[]).includes(value);
}

/** The Typst the compiler and the next open both accept. */
export function serializeCitation(shape: CitationShape): string {
  const key = shape.citekey;
  const supplement = shape.supplement ?? '';
  if (isCitationForm(shape.form)) {
    const parts = [`form: "${shape.form}"`];
    if (supplement) parts.push(`supplement: [${supplement}]`);
    return `#cite(<${key}>, ${parts.join(', ')})`;
  }
  return supplement ? `@${key}[${supplement}]` : `@${key}`;
}

/**
 * A `#cite(…)` at `index` that is exactly a label plus `form: prose|year|author`
 * and an optional `supplement: […]`. Returns null when the call is anything
 * else — the caller must not consume the `#`.
 */
export function matchKnownCiteCall(
  text: string,
  index: number,
): { shape: CitationShape; end: number } | null {
  if (!text.startsWith('#cite(', index)) return null;
  const split = splitCallArgs(text, index + 5); // the '(' of `#cite(`
  if (!split) return null;
  // A content block glued to the call is a further argument. Not this shape.
  if (text[split.end] === '[') return null;

  let citekey = '';
  let form: CitationForm | '' = '';
  let sawForm = false;
  let supplement: string | null = null;

  for (const arg of split.args) {
    if (!arg) continue;
    const label = /^<([a-zA-Z][\w:.-]*)>$/.exec(arg);
    if (label) {
      if (citekey || !CITE_KEY.test(label[1])) return null;
      citekey = label[1];
      continue;
    }
    const formMatch = /^form\s*:\s*"(prose|year|author)"$/.exec(arg);
    if (formMatch && isCitationForm(formMatch[1])) {
      if (sawForm) return null;
      sawForm = true;
      form = formMatch[1];
      continue;
    }
    const sup = /^supplement\s*:\s*\[([\s\S]*)\]$/.exec(arg);
    if (sup) {
      if (supplement !== null) return null;
      supplement = sup[1];
      continue;
    }
    if (/^supplement\s*:\s*none$/.test(arg)) {
      if (supplement !== null) return null;
      supplement = '';
      continue;
    }
    return null;
  }

  if (!citekey || !sawForm || !form) return null;
  return { shape: { citekey, form, supplement: supplement ?? '' }, end: split.end };
}

/** Arguments of a parenthesised call, split on commas that are not nested. */
function splitCallArgs(
  text: string,
  openParen: number,
): { args: string[]; end: number } | null {
  if (text[openParen] !== '(') return null;
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inStr = false;
  let argStart = openParen + 1;
  const args: string[] = [];

  for (let i = openParen; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (c === '\\') { i++; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === '(') paren++;
    else if (c === ')') {
      paren--;
      if (paren === 0) {
        const last = text.slice(argStart, i).trim();
        if (last) args.push(last);
        return { args, end: i + 1 };
      }
    } else if (c === '[') bracket++;
    else if (c === ']') {
      if (bracket === 0) return null;
      bracket--;
    } else if (c === '{') brace++;
    else if (c === '}') {
      if (brace === 0) return null;
      brace--;
    } else if (c === ',' && paren === 1 && bracket === 0 && brace === 0) {
      args.push(text.slice(argStart, i).trim());
      argStart = i + 1;
    }
  }
  return null;
}
