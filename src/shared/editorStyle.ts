/**
 * Translates a project's `ProjectStyle` (from `style.json` or inferred from
 * `style.typ`) into CSS custom properties (`--ed-*`) for the live ProseMirror
 * editor, and builds `@font-face` rules for the bundled OFL fonts served via
 * `penwright-font://`.
 *
 * Pure & dependency-free so both the renderer and headless tests can use it.
 */

import type { ProjectStyle, SectionStyle, StyleColors, StyleHeadings } from './styleTypes';

const WEIGHT: Record<string, string> = {
  thin: '100',
  extralight: '200',
  light: '300',
  regular: '400',
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
  black: '900',
};

function cssWeight(w: string | undefined): string {
  const t = (w || '').trim().toLowerCase();
  if (/^\d+$/.test(t)) return t;
  return WEIGHT[t] ?? '400';
}

function parseLen(s: string | undefined): { value: number; unit: string } | null {
  const m = (s || '').trim().match(/^(-?\d+(?:\.\d+)?)(pt|mm|cm|in|em|%)$/);
  if (!m) return null;
  return { value: parseFloat(m[1]), unit: m[2] };
}

function lenToEm(s: string | undefined, basePt: number): number | null {
  const p = parseLen(s);
  if (!p) return null;
  switch (p.unit) {
    case 'em': return p.value;
    case 'pt': return p.value / basePt;
    case 'mm': return (p.value * 72 / 25.4) / basePt;
    case 'cm': return (p.value * 72 / 2.54) / basePt;
    case 'in': return (p.value * 72) / basePt;
    case '%': return p.value / 100;
    default: return null;
  }
}

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);
const round = (n: number, d = 3) => Number(n.toFixed(d));

/** Standard Typst paper sizes in mm: [width, height] in portrait. */
const PAPER_MM: Record<string, [number, number]> = {
  a2: [420, 594],
  a3: [297, 420],
  a4: [210, 297],
  a5: [148, 210],
  a6: [105, 148],
  'iso-b5': [176, 250],
  'us-letter': [215.9, 279.4],
  'us-legal': [215.9, 355.6],
  'us-executive': [184.15, 266.7],
  'presentation-16-9': [297, 167],
  'presentation-4-3': [280, 210],
};

function lenToMm(s: string | undefined, basePt: number): number | null {
  const p = parseLen(s);
  if (!p) return null;
  switch (p.unit) {
    case 'mm': return p.value;
    case 'cm': return p.value * 10;
    case 'in': return p.value * 25.4;
    case 'pt': return p.value * (25.4 / 72);
    case 'em': return p.value * basePt * (25.4 / 72);
    default: return null;
  }
}

function safeColor(raw: string | undefined, fallback: string): string {
  const s = (raw || '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^(rgb|rgba|hsl|hsla)\([0-9.,%\s/]*\)$/i.test(s)) return s;
  return fallback;
}

function fontStack(name: string | undefined, kind: 'body' | 'heading' | 'code'): string {
  const generic = kind === 'code'
    ? 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
    : /(sans|inter|helvetica|arial|roboto|grotesk|segoe|system|plex sans|figtree|work|fira sans)/i.test(name || '')
      ? '-apple-system, BlinkMacSystemFont, system-ui, sans-serif'
      : 'Georgia, "Times New Roman", serif';
  const safe = (name || '').replace(/["'<>;{}()\\]/g, '').trim().slice(0, 60);
  return safe ? `"${safe}", ${generic}` : generic;
}

function mergeSection(base: ProjectStyle, section: SectionStyle | undefined): ProjectStyle {
  if (!section) return base;
  const headings = { ...base.headings };
  const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;
  for (const lvl of levels) {
    const ov = section.headings?.[lvl];
    if (ov) {
      headings[lvl] = {
        size: ov.size || base.headings[lvl].size,
        weight: ov.weight || base.headings[lvl].weight,
        color: ov.color || base.headings[lvl].color,
        marginTop: ov.marginTop || base.headings[lvl].marginTop,
      };
    }
  }
  return {
    ...base,
    colors: {
      primary: section.colors?.primary || base.colors.primary,
      accent: section.colors?.accent || base.colors.accent,
      text: section.colors?.text || base.colors.text,
      background: section.colors?.background || base.colors.background,
      muted: section.colors?.muted || base.colors.muted,
    },
    fonts: {
      body: section.fonts?.body || base.fonts.body,
      heading: section.fonts?.heading || base.fonts.heading,
      code: section.fonts?.code || base.fonts.code,
    },
    scale: {
      ...base.scale,
      base: section.scaleBase || base.scale.base,
      leading: section.scaleLeading || base.scale.leading,
    },
    headings,
  };
}

/**
 * Converts a `ProjectStyle` (with optional chapter section-style overlay) into
 * `--ed-*` CSS custom properties applied on `.editor-container`.
 */
export function editorStyleToCssVars(
  rawStyle: ProjectStyle,
  sectionId?: string | null,
): Record<string, string> {
  const section = sectionId
    ? (rawStyle.sections ?? []).find((s) => s.id === sectionId)
    : undefined;
  const style = mergeSection(rawStyle, section);

  const colors: StyleColors = {
    primary: safeColor(style.colors.primary, '#18181b'),
    accent: safeColor(style.colors.accent, '#c2410c'),
    text: safeColor(style.colors.text, '#18181b'),
    background: safeColor(style.colors.background, '#ffffff'),
    muted: safeColor(style.colors.muted, '#71717a'),
  };
  const slotColor = (slot: keyof StyleColors) => colors[slot] ?? colors.text;

  const baseParsed = parseLen(style.scale.base);
  const bpt = baseParsed?.unit === 'pt' ? clamp(baseParsed.value, 8, 18) : 11;
  // Map print pt size to a comfortable screen reading size (11pt → 15.5px),
  // preserving small-vs-large feel without making 9pt footnotes unreadable.
  const screenPx = round(clamp(bpt * (15.5 / 11), 14, 19), 1);

  const leadingEm = lenToEm(style.scale.leading, bpt) ?? 0.65;
  const lineHeight = round(clamp(1 + leadingEm, 1.3, 2.2), 2);

  const spacingEm = lenToEm(style.scale.paragraphSpacing, bpt) ?? 1.2;
  const indentEm = lenToEm(style.scale.firstLineIndent, bpt) ?? 0;
  // Keep a small visible paragraph gap when there's no first-line indent so
  // paragraphs stay scannable while editing.
  const rawGap = Math.max(spacingEm - leadingEm, 0);
  const parSpacingEm = round(indentEm > 0 ? Math.min(rawGap, 0.8) : clamp(rawGap, 0.35, 1.4), 2);

  const preamble = style.custom?.preamble ?? '';
  const justified = /\bpar\(\s*[^)]*justify:\s*true/.test(preamble);

  // Sheet geometry derived from layout.paper, orientation, and margin.
  // 96 CSS px / 25.4 mm ≈ 3.78 px/mm gives real A4 proportions (~794px wide)
  // while keeping A5 compact (~560px) and clamping oversized poster formats.
  const paperKey = (style.layout.paper || 'a4').trim().toLowerCase();
  const [rawW, rawH] = PAPER_MM[paperKey] ?? PAPER_MM.a4;
  const pageMm = style.layout.orientation === 'landscape' ? Math.max(rawW, rawH) : rawW;
  const pxPerMm = 3.78;
  const pageWidthPx = Math.round(clamp(pageMm * pxPerMm, 540, 960));
  const marginMm = lenToMm(style.layout.margin, bpt) ?? 25;
  const pagePadXPx = Math.round(clamp(marginMm * pxPerMm * 0.82, 54, 104));
  const pagePadYPx = Math.round(clamp(marginMm * pxPerMm * 0.64, 44, 84));

  const vars: Record<string, string> = {
    '--ed-font-body': fontStack(style.fonts.body, 'body'),
    '--ed-font-heading': fontStack(style.fonts.heading, 'heading'),
    '--ed-font-code': fontStack(style.fonts.code, 'code'),
    '--ed-color-primary': colors.primary,
    '--ed-color-accent': colors.accent,
    '--ed-color-text': colors.text,
    '--ed-color-bg': colors.background,
    '--ed-color-muted': colors.muted,
    '--ed-font-size': `${screenPx}px`,
    '--ed-line-height': `${lineHeight}`,
    '--ed-par-spacing': `${parSpacingEm}em`,
    '--ed-par-indent': indentEm > 0 ? `${round(clamp(indentEm, 0, 3), 2)}em` : '0',
    '--ed-par-align': justified ? 'justify' : 'left',
    '--ed-page-width': `${pageWidthPx}px`,
    '--ed-page-pad-x': `${pagePadXPx}px`,
    '--ed-page-pad-y': `${pagePadYPx}px`,
  };

  const levels: ReadonlyArray<keyof Pick<StyleHeadings, 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'>> = [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  ];
  const defaultSizes: Record<(typeof levels)[number], number> = {
    h1: 1.85, h2: 1.45, h3: 1.2, h4: 1.06, h5: 0.98, h6: 0.92,
  };
  for (const lvl of levels) {
    const h = style.headings[lvl];
    const sizeEm = lenToEm(h.size, bpt);
    const mtEm = lenToEm(h.marginTop, bpt);
    vars[`--ed-${lvl}-size`] = `${round(clamp(sizeEm ?? defaultSizes[lvl], 0.88, 2.6), 2)}em`;
    vars[`--ed-${lvl}-weight`] = cssWeight(h.weight);
    vars[`--ed-${lvl}-color`] = slotColor(h.color);
    vars[`--ed-${lvl}-mt`] = `${round(clamp(mtEm ?? 1.2, 0.6, 2.4), 2)}em`;
  }

  // Elements (blockquote, table, code block)
  const bq = style.elements.blockquote;
  const bqBorderW = parseLen(bq.borderWidth);
  vars['--ed-bq-border-color'] = slotColor(bq.borderColor);
  vars['--ed-bq-border-width'] = bqBorderW ? `${clamp(bqBorderW.value, 1, 6)}${bqBorderW.unit === 'pt' ? 'px' : bqBorderW.unit}` : '2px';
  const bqPadEm = lenToEm(bq.paddingLeft, bpt);
  vars['--ed-bq-padding-left'] = `${round(clamp(bqPadEm ?? 1, 0.5, 2.5), 2)}em`;
  vars['--ed-bq-color'] = slotColor(bq.textColor);
  vars['--ed-bq-style'] = bq.italic ? 'italic' : 'normal';

  const tbl = style.elements.table;
  vars['--ed-th-bg'] = slotColor(tbl.headerBackground);
  vars['--ed-th-color'] = slotColor(tbl.headerTextColor);
  vars['--ed-td-border'] = `color-mix(in srgb, ${slotColor(tbl.borderColor)} 45%, transparent)`;
  vars['--ed-td-alt-bg'] = tbl.alternateRowFill
    ? `color-mix(in srgb, ${colors.muted} 10%, transparent)`
    : 'transparent';

  const cb = style.elements.codeBlock;
  const cbBg = safeColor(cb.background, '');
  vars['--ed-code-bg'] = cbBg || `color-mix(in srgb, ${colors.muted} 11%, transparent)`;
  const cbRad = parseLen(cb.borderRadius);
  vars['--ed-code-radius'] = cbRad ? `${clamp(cbRad.value, 0, 12)}${cbRad.unit === 'pt' ? 'px' : cbRad.unit}` : '6px';

  return vars;
}

export interface BundledFontEntry {
  family: string;
  slug: string;
  files: string[];
}

function inferStaticWeight(filename: string): string {
  if (/extralight|ultralight/i.test(filename)) return '200';
  if (/extrabold|ultrabold/i.test(filename)) return '800';
  if (/semibold|demibold|demi/i.test(filename)) return '600';
  if (/thin|hairline/i.test(filename)) return '100';
  if (/light/i.test(filename)) return '300';
  if (/medium/i.test(filename)) return '500';
  if (/bold/i.test(filename)) return '700';
  if (/black|heavy/i.test(filename)) return '900';
  return '400';
}

/**
 * Generates `@font-face` rules for every bundled OFL font file (all weights +
 * italics, including variable weight ranges). Defaults to `penwright-font://`
 * (Electron); pass `resolveUrl` for other hosts (e.g. iPad data URLs).
 */
export function buildBundledFontFaces(
  fonts: readonly BundledFontEntry[],
  resolveUrl?: (slug: string, file: string) => string | null,
): string {
  const rules: string[] = [];
  for (const f of fonts) {
    const family = f.family.replace(/["'<>;{}()\\]/g, '').trim();
    if (!family || !f.slug || !Array.isArray(f.files)) continue;
    for (const file of f.files) {
      if (!/\.(ttf|otf|woff2?)$/i.test(file)) continue;
      const isVariable = /\[[^\]]*wght[^\]]*\]|\bVar[-_]/i.test(file);
      const italic = /italic|oblique/i.test(file);
      const weight = isVariable ? '100 900' : inferStaticWeight(file);
      const ext = file.split('.').pop()?.toLowerCase();
      const fmt = ext === 'otf' ? 'opentype' : ext === 'woff2' ? 'woff2' : ext === 'woff' ? 'woff' : 'truetype';
      const url = resolveUrl
        ? resolveUrl(f.slug, file)
        : `penwright-font://${encodeURIComponent(f.slug)}/${encodeURIComponent(file)}`;
      if (!url) continue;
      rules.push(
        `@font-face { font-family: ${JSON.stringify(family)}; src: url("${url}") format("${fmt}"); font-weight: ${weight}; font-style: ${italic ? 'italic' : 'normal'}; font-display: swap; }`,
      );
    }
  }
  return rules.join('\n');
}
