<div align="center">

<img src="documentation/penwright-logo.svg" alt="Penwright" width="340">

**Write. Design. Typeset.**

A WYSIWYG editor for [Typst](https://typst.app) documents — on the Mac, and for writing on the iPad.
From academic theses to design-grade magazines, brochures and reports.

![version](https://img.shields.io/badge/version-0.22.0-3b6ea5)
![platform](https://img.shields.io/badge/macOS-Apple%20Silicon-111111?logo=apple)
![iPad](https://img.shields.io/badge/iPad-writing%20host-111111?logo=apple)
![license](https://img.shields.io/badge/license-PolyForm%20Strict%201.0.0-3fa45b)

</div>

---

Penwright is for **writing and design** in one place: a rich WYSIWYG editor, and on the Mac a live PDF,
themes and print export — without installing Typst (the CLI is bundled with the Mac app). Every project is
a folder. Chapter versions, auto-backups, comments and design tokens live
inside it, so copying the folder — Dropbox included — takes the whole state along.

The app is **free for everyone, including companies.** You may run it. You may not reuse
this repository’s source in another project. Details below.

## Two hosts

| Host | What it is |
|---|---|
| **Mac** | The Electron app. Writing, design, live PDF, export, MCP server. |
| **iPad** | A Tauri writing host in the same repo. The same editor, the same project folder, **in-process Typst 0.15.1 live PDF preview**, PDF export and project-wide search. No design studio. |

The Mac app does not auto-reopen a project. It starts at the Start Screen.

## Chapter versions

A version is **one named copy of one chapter**, not a snapshot of the whole project and not a Git commit.

- You save a version of the **.typ file in the active tab**.
- It is stored as a normal file: `versions/<chapter path>/<name>.typ`. A chapter `chapters/01.typ` with the name `Entwurf` lives at `versions/chapters/01.typ/Entwurf.typ`. The folder is named after the file on purpose, including the `.typ`.
- The suggested name is `Dateiname_V1_2026_10_10`. You can change it. The next free `V` number is used when that name already exists.
- In the **History** tab, versions are grouped by chapter. The **⋮** menu on a row offers **Read**, **Edit**, **Make main**, **Rename** and **Delete**.
- **Read** opens the version as a tab you cannot type into. **Edit** opens it as its own file; what you type stays in that version and does not change the living chapter.
- **Make main** swaps the two texts. The living chapter becomes what the version said. The version keeps its name and afterwards holds what the chapter used to say.

Dropbox copies the `versions/` folder with the project, so the same versions show up on the iPad.

Git is not the version system. Penwright does not create commits for versions. A `.git` folder you already have is left in place. A `.gitignore` is still written so `.penwright/` stays out of a repository you keep yourself.

### Two other safety nets

These are not versions. They live in `penwright/` inside the project and stay out of the file tree. Older copies under `.penwright/` are still read.

| Net | What it keeps | Where |
|---|---|---|
| **Auto-backups** | Timed copies of the project’s `.typ` and `.bib` files, including the open chapter | `penwright/backups/` |
| **AI changes** | The previous text of a file before an agent overwrote it, including files you do not have open | `penwright/ai-snapshots/` |

**History & Restore** in the Project tab lists the backups and the AI changes. Restoring a backup puts the whole project back to that time. **Undo last** on an AI change restores that one file. Chapter versions stay in the list above that button.

On the iPad both nets work against the same folders. The backup interval and how many copies to keep are set in that window. The iPad does not run the agent; it can still undo a snapshot the Mac agent already wrote into the project.

## iPad

The iPad app is for writing in a project that already lives in a folder you can open (Dropbox included). It uses the same serializer as the Mac, so a chapter saved on one device opens on the other.

**It can**

- Open a project folder, create a project from a template or a bundled preset, and close it
- Edit `.typ` chapters, add folders and images, and manage chapters (`#include`) and comments
- Save, read, edit, rename and delete chapter versions, and swap one in as the living chapter
- Render a **live PDF preview** completely offline via an in-process Typst 0.15.1 compiler (bundled OFL fonts & `@preview` packages), with single/2-up view, zoom, click-in-PDF source jump, optional **Styled Sheet** editor view, and **Export PDF** directly into the project folder
- Find and replace in the open chapter **and across the whole project** (`Cmd+Shift+F`, leaving `style.typ` untouched), insert a cross-reference, and complete `@` citations from the project’s `.bib` files, including `zotero.bib`
- Open PDFs that sit in the project, including `sources/`
- Open a linked Zotero PDF from a Dropbox folder you pick once. The file stays in that folder; it is not copied into `sources/`. The match is the file name stored in `zotero.bib`
- Keep auto-backups and step back the latest AI edit
- Use the same menu names as the Mac menu bar, from a button in the top bar: save, sidebar, editor zoom, the user guide, shortcuts, about

**It does not**

- Export DOCX or print-ready bleed PDF
- Run the design tools (`style.typ` stays untouched on iPad)
- Watch a Better BibTeX export. Linking the library — copying `zotero.bib` and keeping it updated while Zotero runs — stays on the Mac. The iPad reads the `zotero.bib` that is already in the project

## Two apps, one desk — or each on its own

Penwright is part of a small suite. The pieces **fit together** and **each works alone**.

| App | Job |
|---|---|
| **[apROPos](https://github.com/renejes/apropos)** | Transparent AI research: verifiable sources, synthesis matrix, retraction guard. Syncs `references.bib` (with linked PDFs, no copy) and `apropos-dossier.md` straight into your Penwright project — no Zotero required. |
| **Penwright** (this repo) | Writing and design. You write in the editor and, on the Mac, shape the page in the same project. |

Used together: research → write and typeset here.

Penwright also opens an existing Typst project or the bundled sample. **File → Import Markdown…** on the Mac turns one Markdown file into a new `.typ`.

## AI via MCP (bring your own agent)

Penwright deliberately has **no built-in vendor-locked chat**. Instead it ships a standalone
**MCP server with 65 typed tools** so you can work with whichever AI host you already use:
**Antigravity**, **Claude Desktop**, **Claude Code**, **Cursor IDE**, or **Codex**.

- Right-click any selection in Penwright → **Pin selection for AI (MCP)** so your agent can read the exact passage + design snapshot via `penwright_get_selection`.
- `penwright_render_page` lets the agent inspect the actual compiled PDF pages visually.
- Every design change goes through compile-verify + automatic rollback on error (`safeApply`).
- Every external AI edit is automatically snapshotted under `penwright/ai-snapshots/` for 1-click undo inside Penwright.
- Configure **Antigravity**, **Claude Desktop**, **Claude Code**, **Cursor**, or copy a generic JSON snippet from one unified dialog under **Help → MCP Connection…**.

## Features on the Mac

**Writing**
- WYSIWYG editor (TipTap / ProseMirror) with custom Typst nodes — headings (`h1`–`h6` hierarchy),
  math, figures, tables (including `#figure(table(...), caption: [...]) <label>` with editable
  caption & label), live `#outline()` TOC card, quiet inline citations (`@key` + `#cite` forms),
  cross-references, superscript footnotes, inline comments, term lists, magazine building blocks
- **Styled / Plain view toggle** in the status bar (Mac & iPad): mirrors the project's `style.json` (or inferred
  `style.typ`) fonts, heading scale, colors, paper sheet geometry, and real Typst PDF page-number
  markers (`p. 4` / `S. 4`) beside headings — or switches back to a full-bleed neutral canvas
- Live PDF preview (pdf.js), single page or 2-up spread, that stays usable on 100+ pages
- Project-wide outline (`Chapter | Document`), multi-chapter total word count & project word goal,
  collapsible **Sources** browser (filter Cited/Unused, backlinks, one-click cite & PDF open),
  pre-export **Preflight** (missing refs, missing images, open comments), table column align/width/booktabs
  and figure-image caption/label controls
- Linked source libraries (**apROPos** or **Zotero**): a page on each citation (`@key[S. 12]`),
  PDFs opened directly via the `file` field in `references.bib` or `zotero.bib` without
  copying them into `sources/`, and connected MCP agents can search every paper in the project's
  `.bib` files (`penwright_search_sources`) as well as read `apropos-dossier.md`
- Bilingual UI (English + German), switchable at runtime
- Same suite surfaces as Sprechblatt and apROPos (desk, sidebar, white paper). Penwright’s focus colour is orange (`#c2410c`). Toolbar, start screen and sidebar use Lucide.

**Design**
- Themes, palettes, layouts, bundled OFL fonts, parametric design elements, per-chapter
  section styles
- Every design change is compiled **before** it is kept, and rolled back if it would break
  the document
- Print-ready PDF: bleed, crop marks, inner/outer margins, dpi pre-flight
- Fully offline: Typst CLI, 24 Typst packages and the fonts ship in the app

**Export & AI**
- PDF (what the preview shows), print-ready bleed PDF, and journal-grade DOCX
- Markdown import · Zotero `.bib` kept in step while the Mac app is running · 11 curated writing presets
- **MCP server (65 tools)** for Antigravity, Claude Desktop, Claude Code, Cursor IDE, and Codex — all configurable in one click under **Help → MCP Connection…** (plus generic JSON copy). No Penwright key, no time limit.
  `penwright_save_version` writes a named chapter under `versions/`. Restore swaps it with the living file.

## Tech stack

Mac: Electron 41 · electron-vite 5 · Svelte 5 (runes) · TipTap / ProseMirror 3 · pdf.js ·
bundled Typst 0.15.1 · standalone MCP server (`@modelcontextprotocol/server`)

iPad: Tauri 2 · the same Svelte editor · scoped folder access · in-process Typst 0.15.1 (offline)

## Development

```bash
npm install
npm run dev            # Mac app; the script unsets ELECTRON_RUN_AS_NODE
npm test               # typecheck + editor / corpus / MCP gates (~2 min)
npm run build          # main + preload + renderer
npm run package:mac    # signed DMG (Developer ID; not notarized)
npm run dev:ipad       # iPad UI in the browser
npm run ipad           # Tauri iOS dev build
```

From a VS Code / Cursor terminal the scripts prefix `unset ELECTRON_RUN_AS_NODE`
(already in the npm scripts).

The in-app User Guide is `documentation/handbook.md` (English) and
`documentation/handbuch.md` (German).

## Status

Pre-release **0.22.0**. macOS / Apple Silicon (`Penwright-0.22.0-arm64.dmg`), Developer-ID signed, not notarized. First launch may need
Finder → right-click → Open. Styled WYSIWYG sheet view with live `style.json`/`style.typ` design mirror, bundled OFL fonts, real PDF page markers beside headings, anchored link popover, cross-mark Find & Replace, document stats & word goal, clean HTML paste, upgraded DOCX export (headers/footers, Word comments, internal cross-references, table column widths), unified History, hardened style/backup guards, and Dropbox/cloud conflict detection & diff dialog.

The iPad app installed on the paired **iPad Air 11** is **0.22.0** (development
profile, not the App Store), now featuring an **in-process Typst 0.15.1 live PDF preview** (offline with bundled OFL fonts & `@preview` packages), PDF export into the project folder, project-wide search, and Dropbox/cloud sync conflict handling. Chat, design studio and the draft tree stay on the Mac. The first launch may ask you to trust the developer under Settings →
General → VPN & Device Management. Windows is scaffolded (unverified on a real device).

## License

**Source-available, not Open Source.** [PolyForm Strict 1.0.0](LICENSE-PolyForm-Strict-1.0.0.md)
plus additional permissions in [`LICENSE.md`](LICENSE.md). © René Jesser.

| You may | You may not |
|---|---|
| **Run the app** for any purpose, including commercially — no key, no fee, no “personal vs business” question | **Distribute** Penwright (the app or this source) to anyone else |
| **Read** the source, audit it, and **build it for your own use** | **Reuse this code** in another project, product, or competing editor |
| Use every feature, including the MCP server | Ship a fork, or copy modules out of this repo into yours |

The legal text is [`LICENSE.md`](LICENSE.md). Where this table and those terms disagree,
the terms win.

Bundled Typst packages and fonts keep their own licenses — see
[`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).

Bug reports, documents that break the round-trip, and wording fixes are welcome.
**Code pull requests are not accepted** — see [`CONTRIBUTING.md`](CONTRIBUTING.md).
