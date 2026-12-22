/**
 * Pre-export preflight checks for PDF and DOCX exports.
 *
 * Pure and Node-free so unit tests can drive every check directly without
 * Electron or Typst. Surfaces non-blocking warnings before the user exports:
 *   1. Unresolved `@key` / `#cite(<key>)` references (neither a `.bib` key nor
 *      a defined `<label>` anywhere in the project)
 *   2. Missing relative image files referenced via `image("...")`
 *   3. Unresolved review comments in `comments/`
 */

import { extractReferencedKeys, stripTypstNonProse } from './citationUsage';
import { resolveRelativePosix } from './projectOverview';

export type PreflightIssueKind = 'missing-ref' | 'missing-image' | 'open-comment';

export interface PreflightIssue {
  kind: PreflightIssueKind;
  /** Project-relative POSIX file path where the issue lives. */
  relPath: string;
  /** 1-based line number (when known). */
  line?: number;
  /** Short identifier (the unresolved key, missing path, or comment anchor). */
  target: string;
  /** Context snippet for jumping / display. */
  snippet: string;
}

export interface PreflightResult {
  issues: PreflightIssue[];
  summary: {
    missingRefs: number;
    missingImages: number;
    openComments: number;
  };
}

export interface PreflightCommentInput {
  file: string;
  anchor: string;
  body: string;
  resolved: boolean;
}

export interface PreflightInput {
  /** `.typ` files in export scope (project-relative POSIX path → source text). */
  files: Map<string, string>;
  /** All BibTeX citekeys known in the project. */
  bibKeys: Set<string>;
  /** All `<label>` definitions across the project. */
  definedLabels: Set<string>;
  /** Existence check for a project-relative POSIX path (returns true if present on disk). */
  fileExists: (relPath: string) => boolean;
  /** Project comments (only unresolved ones belonging to scoped files are flagged). */
  comments: PreflightCommentInput[];
  /** Whether bibliography is included in this export. */
  includeBibliography?: boolean;
}

// Match `#image("path")` or `image("path")` (not preceded by an identifier char).
const IMAGE_CALL_RE = /(^|[^A-Za-z0-9_-])#?image\(\s*"([^"\n]+)"/g;
// Match defined `<label>` outside comments/code so we also catch local labels
// even if the caller passed a subset.
const LABEL_DEF_RE = /<([A-Za-z][A-Za-z0-9_.:-]*)>/g;

export function runExportPreflight(input: PreflightInput): PreflightResult {
  const issues: PreflightIssue[] = [];
  const allLabels = new Set<string>(input.definedLabels);

  // Gather any labels defined inside the scoped files themselves as a safety net.
  for (const [, content] of input.files) {
    const cleaned = stripTypstNonProse(content);
    LABEL_DEF_RE.lastIndex = 0;
    let lm: RegExpExecArray | null;
    while ((lm = LABEL_DEF_RE.exec(cleaned)) !== null) {
      allLabels.add(lm[1]);
    }
  }

  const scopedNormPaths = new Set<string>();

  for (const [rawRel, content] of input.files) {
    const relPath = rawRel.replace(/\\/g, '/').replace(/^\.\//, '');
    scopedNormPaths.add(relPath);

    // 1. Missing citations / cross-references
    for (const ref of extractReferencedKeys(content)) {
      if (input.bibKeys.has(ref.key) || allLabels.has(ref.key)) continue;
      issues.push({
        kind: 'missing-ref',
        relPath,
        line: ref.line,
        target: `@${ref.key}`,
        snippet: ref.snippet,
      });
    }

    // 2. Missing image files
    const cleaned = stripTypstNonProse(content);
    const lines = cleaned.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.includes('image(')) continue;
      IMAGE_CALL_RE.lastIndex = 0;
      let im: RegExpExecArray | null;
      while ((im = IMAGE_CALL_RE.exec(line)) !== null) {
        const imgPath = im[2].trim();
        if (!imgPath || /^https?:\/\//i.test(imgPath)) continue;
        // Resolve both relative to the `.typ` file and relative to the project
        // root (Typst resolves `/foo` from root and relative paths from the file).
        const resolvedFromFile = imgPath.startsWith('/')
          ? imgPath.slice(1)
          : resolveRelativePosix(relPath, imgPath);
        const resolvedFromRoot = imgPath.replace(/^\/+/, '');
        if (!input.fileExists(resolvedFromFile) && !input.fileExists(resolvedFromRoot)) {
          issues.push({
            kind: 'missing-image',
            relPath,
            line: i + 1,
            target: imgPath,
            snippet: line.trim().slice(0, 100),
          });
        }
      }
    }
  }

  // 3. Unresolved comments in scoped files
  for (const c of input.comments) {
    if (c.resolved) continue;
    const normFile = c.file.replace(/\\/g, '/').replace(/^\.\//, '');
    if (scopedNormPaths.size > 0 && !scopedNormPaths.has(normFile)) continue;
    issues.push({
      kind: 'open-comment',
      relPath: normFile,
      target: c.anchor.trim().slice(0, 60) || '(comment)',
      snippet: c.body.trim().split('\n')[0]?.slice(0, 100) || c.anchor.trim().slice(0, 100),
    });
  }

  let missingRefs = 0;
  let missingImages = 0;
  let openComments = 0;
  for (const issue of issues) {
    if (issue.kind === 'missing-ref') missingRefs++;
    else if (issue.kind === 'missing-image') missingImages++;
    else if (issue.kind === 'open-comment') openComments++;
  }

  return {
    issues,
    summary: { missingRefs, missingImages, openComments },
  };
}
