/**
 * Project-wide outline and word/character statistics across `#include`d
 * chapters. Pure and Node-free so both the Mac main process and the iPad
 * browser host compute identical overviews.
 */

export interface ProjectHeading {
  level: number;
  title: string;
  /** 1-based line number inside its `.typ` file. */
  line: number;
}

export interface ProjectChapterOverview {
  /** Project-relative POSIX path (e.g. `chapters/01-intro.typ` or `main.typ`). */
  relPath: string;
  /** Display title (first H1 or cleaned filename). */
  title: string;
  words: number;
  charsWithSpaces: number;
  charsNoSpaces: number;
  paragraphs: number;
  headings: ProjectHeading[];
}

export interface ProjectOverviewHeading extends ProjectHeading {
  relPath: string;
  chapterTitle: string;
}

export interface ProjectOverview {
  rootRel: string;
  multiChapter: boolean;
  chapters: ProjectChapterOverview[];
  headings: ProjectOverviewHeading[];
  totalWords: number;
  totalCharsWithSpaces: number;
  totalCharsNoSpaces: number;
  totalParagraphs: number;
  totalMinutes: number;
}

export interface TypstTextStats {
  words: number;
  charsWithSpaces: number;
  charsNoSpaces: number;
  paragraphs: number;
}

const INCLUDE_LINE_RE = /^[ \t]*#include\s+"([^"]+)"/;
const HEADING_LINE_RE = /^[ \t]*(={1,6})\s+(.+?)\s*$/;
const OPENER_TITLE_RE = /\btitle\s*:\s*(?:"([^"\n]+)"|\[([^\]\n]+)\])/;
const DIRECTIVE_LINE_RE = /^[ \t]*#(?:import|include|set|show|let|bibliography|outline|pagebreak|v|h|line|metadata|counter|context)\b/;

/** Normalize a relative path against a base file's directory (POSIX). */
export function resolveRelativePosix(baseFileRel: string, target: string): string {
  const cleanTarget = target.replace(/\\/g, '/').replace(/^\.\//, '');
  const baseParts = baseFileRel.replace(/\\/g, '/').split('/');
  baseParts.pop(); // drop filename
  const combined = cleanTarget.startsWith('/')
    ? cleanTarget.slice(1).split('/')
    : [...baseParts, ...cleanTarget.split('/')];
  const stack: string[] = [];
  for (const part of combined) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

/** Strip block comments and fenced code blocks while preserving line counts. */
function stripCommentsAndCode(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  let inFence = false;
  let blockCommentDepth = 0;

  for (const raw of lines) {
    const trimmed = raw.trimStart();
    if (blockCommentDepth === 0 && trimmed.startsWith('```')) {
      // Single-line fenced span ```foo``` does not toggle multi-line fence.
      const rest = trimmed.slice(3);
      if (!rest.includes('```')) {
        inFence = !inFence;
      }
      out.push('');
      continue;
    }
    if (inFence) {
      out.push('');
      continue;
    }

    let cleaned = '';
    let i = 0;
    while (i < raw.length) {
      if (blockCommentDepth > 0) {
        if (raw[i] === '/' && raw[i + 1] === '*') {
          blockCommentDepth++;
          i += 2;
        } else if (raw[i] === '*' && raw[i + 1] === '/') {
          blockCommentDepth--;
          i += 2;
        } else {
          i++;
        }
        continue;
      }
      if (raw[i] === '/' && raw[i + 1] === '*') {
        blockCommentDepth++;
        i += 2;
        continue;
      }
      if (raw[i] === '/' && raw[i + 1] === '/') {
        const before = raw.slice(Math.max(0, i - 6), i);
        if (!/https?:$/i.test(before)) {
          break;
        }
      }
      cleaned += raw[i];
      i++;
    }
    out.push(cleaned);
  }
  return out.join('\n');
}

function cleanHeadingTitle(raw: string): string {
  return raw
    .replace(/\s*<[A-Za-z0-9_.:-]+>\s*$/, '')
    .replace(/[*_`]/g, '')
    .replace(/\\([*_\[\]#$<>])/g, '$1')
    .trim();
}

/** Extract heading entries from a Typst source string with 1-based line numbers. */
export function extractTypstHeadings(source: string): ProjectHeading[] {
  const cleaned = stripCommentsAndCode(source);
  const lines = cleaned.split('\n');
  const headings: ProjectHeading[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const m = lines[idx].match(HEADING_LINE_RE);
    if (!m) continue;
    const title = cleanHeadingTitle(m[2]);
    if (!title) continue;
    headings.push({
      level: m[1].length,
      title,
      line: idx + 1,
    });
  }

  // Fallback for magazine/editorial chapters that declare their title via a
  // macro call such as `#opener(title: "Editorial")` instead of `= Heading`.
  if (headings.length === 0) {
    const m = cleaned.match(OPENER_TITLE_RE);
    if (m) {
      const title = cleanHeadingTitle(m[1] || m[2] || '');
      if (title) {
        const prefix = cleaned.slice(0, m.index ?? 0);
        const line = prefix.split('\n').length;
        headings.push({ level: 1, title, line });
      }
    }
  }

  return headings;
}

function cleanProseLine(line: string): string {
  return line
    // Remove heading markers `=== ` and list prefixes `- `, `+ `, `1. `
    .replace(/^[ \t]*(?:={1,6}|[-+]|\d+\.)\s+/, '')
    // Strip trailing labels `<sec:intro>`
    .replace(/\s*<[A-Za-z0-9_.:-]+>/g, '')
    // Convert `#footnote[text]` / `#strong[text]` / `#emph[text]` to inner text
    .replace(/#(?:footnote|strong|emph|underline|strike|highlight|smallcaps|sub|super)\[([^\]]*)\]/g, '$1')
    // Convert `#link("url")[label]` to `label`
    .replace(/#link\([^)]*\)\[([^\]]*)\]/g, '$1')
    // Convert `#cite(<key>, ...)` to short token
    .replace(/#cite\([^)]*\)/g, 'cite')
    // Strip inline code backticks while keeping their text
    .replace(/`([^`]*)`/g, '$1')
    // Strip emphasis markers
    .replace(/(^|[\s(])[*_](?=\S)/g, '$1')
    .replace(/(?<=\S)[*_](?=[\s.,;:!?)]|$)/g, '')
    // Unescape Typst escapes
    .replace(/\\([*_\[\]#$<>~])/g, '$1')
    .trim();
}

/** Count prose words, characters, and paragraphs in a Typst source string. */
export function countTypstWords(source: string): TypstTextStats {
  const cleaned = stripCommentsAndCode(source);
  const lines = cleaned.split('\n');

  let words = 0;
  let charsWithSpaces = 0;
  let charsNoSpaces = 0;
  let paragraphs = 0;
  let inParagraph = false;
  let braceDepth = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      inParagraph = false;
      continue;
    }

    // Track multi-line code blocks started by `#let` / `#show` / `#set` / `#table` / `#figure`
    if (braceDepth > 0) {
      for (const ch of trimmed) {
        if (ch === '{' || ch === '(') braceDepth++;
        else if (ch === '}' || ch === ')') braceDepth = Math.max(0, braceDepth - 1);
      }
      inParagraph = false;
      continue;
    }

    if (DIRECTIVE_LINE_RE.test(rawLine) || /^#(?:table|figure|image|align|grid|columns|block|box|rect|place|stack)\b/.test(trimmed)) {
      let delta = 0;
      for (const ch of trimmed) {
        if (ch === '{' || ch === '(') delta++;
        else if (ch === '}' || ch === ')') delta = Math.max(0, delta - 1);
      }
      if (delta > 0) braceDepth = delta;
      inParagraph = false;
      continue;
    }

    const isHeading = HEADING_LINE_RE.test(rawLine);
    const prose = cleanProseLine(rawLine);
    if (!prose) {
      inParagraph = false;
      continue;
    }

    if (isHeading) {
      inParagraph = false;
    } else if (!inParagraph) {
      paragraphs++;
      inParagraph = true;
    }

    words += prose.split(/\s+/).filter(Boolean).length;
    charsWithSpaces += prose.length;
    charsNoSpaces += prose.replace(/\s+/g, '').length;
  }

  return { words, charsWithSpaces, charsNoSpaces, paragraphs };
}

function fallbackChapterTitle(relPath: string): string {
  const base = relPath.split('/').pop() ?? relPath;
  const cleaned = base
    .replace(/\.typ$/i, '')
    .replace(/^\d+[-_\s]*/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return cleaned || base;
}

/**
 * Walk the `#include` graph starting from `rootRel` and assemble a complete
 * project outline + aggregate word/character statistics.
 */
export function buildProjectOverview(
  rootRel: string,
  readFile: (rel: string) => string | null,
  overrides?: { openRel?: string; openContent?: string },
): ProjectOverview {
  const normRoot = rootRel.replace(/\\/g, '/').replace(/^\.\//, '');
  const normOpen = overrides?.openRel?.replace(/\\/g, '/').replace(/^\.\//, '');

  const getContent = (rel: string): string | null => {
    if (normOpen && rel === normOpen && typeof overrides?.openContent === 'string') {
      return overrides.openContent;
    }
    return readFile(rel);
  };

  const visited = new Set<string>();
  const orderedFiles: string[] = [];
  let includeCount = 0;

  const visit = (rel: string) => {
    if (visited.has(rel)) return;
    visited.add(rel);
    const content = getContent(rel);
    if (content === null) return;

    const cleaned = stripCommentsAndCode(content);
    const childIncludes: string[] = [];
    for (const line of cleaned.split('\n')) {
      const m = line.match(INCLUDE_LINE_RE);
      if (m) {
        includeCount++;
        childIncludes.push(resolveRelativePosix(rel, m[1]));
      }
    }

    orderedFiles.push(rel);
    for (const child of childIncludes) {
      visit(child);
    }
  };

  visit(normRoot);

  // If the currently open `.typ` file wasn't reached from root (e.g. loose file),
  // still include it when root had no chapters.
  if (normOpen && !visited.has(normOpen) && orderedFiles.length === 0) {
    orderedFiles.push(normOpen);
  }

  const chapters: ProjectChapterOverview[] = [];
  const headings: ProjectOverviewHeading[] = [];
  let totalWords = 0;
  let totalCharsWithSpaces = 0;
  let totalCharsNoSpaces = 0;
  let totalParagraphs = 0;

  for (const rel of orderedFiles) {
    const content = getContent(rel) ?? '';
    const stats = countTypstWords(content);
    const fileHeadings = extractTypstHeadings(content);
    const title = fileHeadings[0]?.title || fallbackChapterTitle(rel);

    // Skip an empty/wrapper root file from the chapter list when it only holds
    // `#import`/`#include` directives and zero prose/headings.
    const isWrapperRoot =
      includeCount > 0 && rel === normRoot && stats.words === 0 && fileHeadings.length === 0;

    if (!isWrapperRoot) {
      chapters.push({
        relPath: rel,
        title,
        words: stats.words,
        charsWithSpaces: stats.charsWithSpaces,
        charsNoSpaces: stats.charsNoSpaces,
        paragraphs: stats.paragraphs,
        headings: fileHeadings,
      });

      for (const h of fileHeadings) {
        headings.push({ ...h, relPath: rel, chapterTitle: title });
      }
    }

    totalWords += stats.words;
    totalCharsWithSpaces += stats.charsWithSpaces;
    totalCharsNoSpaces += stats.charsNoSpaces;
    totalParagraphs += stats.paragraphs;
  }

  const totalMinutes = totalWords === 0 ? 0 : Math.max(1, Math.round(totalWords / 200));

  return {
    rootRel: normRoot,
    multiChapter: includeCount > 0,
    chapters,
    headings,
    totalWords,
    totalCharsWithSpaces,
    totalCharsNoSpaces,
    totalParagraphs,
    totalMinutes,
  };
}
