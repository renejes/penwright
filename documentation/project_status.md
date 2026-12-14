# Penwright — aktueller Stand

> **Stand:** 2026-12-14 · App **0.22.0** · `MCP_SETUP_VERSION` **0.45.0** · Typst **0.15.1** · MCP **65 Tools** · SDK `@modelcontextprotocol/server` **2.0.0** · `@cursor/sdk` **1.5.2** (In-App-Agent, nur Mac)
>
> Diese Datei ist der **aktuelle** Stand, kein Changelog. Session-Verlauf: [handover.md](handover.md), [done/](done/). Offene Arbeit: [next-steps.md](next-steps.md). Architektur für Agents: [CLAUDE.md](../CLAUDE.md).

---

## Was es ist

Penwright ist ein WYSIWYG-Editor für [Typst](https://typst.app)-Dokumente. Produktname **Penwright** (`penwright` in Identifiern). Das Git-Repo heißt weiter `vswrite-desktop`.

Zwei Hosts, ein Projektordner:

| Host | Rolle |
|---|---|
| **Mac** | Electron-App. Schreiben, Gestalten, Live-PDF, Export, Chat, MCP. Typst-CLI ist gebündelt. |
| **iPad** | Tauri-Schreibhost im selben Repo. Derselbe Editor, derselbe Ordner, **In-Process Typst-0.15.1-Live-PDF-Vorschau**, PDF-Export und projektweite Suche. Kein Design-Studio, kein Chat. |

Projekt-first: jedes Projekt ist ein Ordner. Kapitelversionen (`versions/`), Auto-Backups, KI-Snapshots, UI-Präferenzen und In-App-Chats liegen darin. Die Mac-App startet am Start Screen und öffnet kein Projekt von allein. Dropbox ist die Wolke: der Ordner wandert, die Fassung wandert mit.

Zwei Eingänge auf dem Mac:

| Eingang | Wahrheit auf der Platte |
|---|---|
| **Typst-Projekt** | `.typ`-Wurzel, Kapitel per `#include`, Design in `style.typ` |
| **[Easy Writing](https://github.com/renejes/easy-writing)-Ordner** | `project.yaml` + `.mdx` (+ optional `references.bib`). Penwright setzt daraus Typst und **schreibt das Manuskript nicht um**. |

### Drei Apps, ein Schreibtisch — oder jede allein

| App | Rolle |
|---|---|
| **[apROPos](https://github.com/renejes/apropos)** | Transparente KI-Research: Quellen, Provenienz, Synthese-Matrix, Sign-off. Synchronisiert `references.bib` (mit verlinkten PDFs) und `apropos-dossier.md` direkt ins Penwright-Projekt. |
| **[Easy Writing](https://github.com/renejes/easy-writing)** | Das Manuskript. Ordnerprojekt, Markdown/MDX. Kein Layout-Studio. |
| **Penwright** | Satz und Design auf dem Mac. Schreiben auf dem Mac und auf dem iPad. |

---

## Kapitelversionen

Eine Version ist **eine benannte Kopie eines Kapitels**. Kein Git-Commit, kein Snapshot des ganzen Projekts.

- Anlegen bezieht sich auf die **`.typ`-Datei im aktiven Tab**.
- Ablage: `versions/<Kapitelpfad>/<Name>.typ`. Beispiel: `versions/chapters/01.typ/Entwurf.typ`. Der Ordner heißt wie die Datei, inklusive `.typ`.
- Vorschlagsname: `Dateiname_V1_Jahr_Monat_Tag`, editierbar. Die nächste freie `V`-Nummer wird genommen.
- Im Reiter **Projekt**, gruppiert nach Kapitel. Das Menü **⋮** an der Zeile: Lesen, Bearbeiten, Zur Hauptfassung, Umbenennen, Löschen.
- **Lesen** öffnet einen Tab ohne Eingabe. **Bearbeiten** schreibt in die Versionsdatei, nicht in das lebende Kapitel.
- **Zur Hauptfassung** tauscht die beiden Texte. Die Version behält ihren Namen und enthält danach den bisherigen Kapiteltext.

Derselbe Planer (`src/shared/chapterVersions.ts`) läuft auf dem Mac und auf dem iPad. Ein vorhandener `.git`-Ordner im Projekt wird nicht angefasst und nicht als Verlauf benutzt. Eine `.gitignore` wird weiter geschrieben, damit `.penwright/` aus einem eigenen Repo herausbleibt.

### Zwei weitere Netze

| Netz | Was es hält | Wo |
|---|---|---|
| **Auto-Backups** | Zeitkopien der `.typ`- und `.bib`-Dateien, inklusive des offenen Kapitels | `penwright/backups/` |
| **KI-Änderungen** | Der Text einer Datei, bevor ein Agent sie überschrieben hat, auch wenn sie nicht offen war | `penwright/ai-snapshots/` |

**Einheitlicher Verlauf** im Projekt-Reiter bündelt alle drei Netze an einem Ort mit einfachem Umschalter (**Fassungen** | **Auto & KI**): Kapitelversionen direkt anlegen/verwalten, KI-Änderungen mit einem Klick zurückholen und Auto-Backups wiederherstellen. Vor jedem Backup-Restore legt Penwright (auf Mac **und** iPad) automatisch ein Sicherheits-Backup des aktuellen Stands an, sodass auch ein Restore jederzeit rückgängig machbar ist.

**Dropbox- & Cloud-Sync-Schutz (Mac & iPad).** Temporäre Vorschau-/Verify-PDFs landen auf dem Mac im OS-Temp-Ordner (`os.tmpdir()`) statt im Dropbox-Ordner — kein Sync-Rauschen mehr beim Tippen. Landet eine externe Änderung (z. B. Dropbox-Sync zwischen Mac und iPad) bei sauberem Puffer, lädt Penwright nahtlos nach (inkl. automatischer Vordergrund-Prüfung auf dem iPad beim Zurückkehren in die App); bei ungespeicherten eigenen Änderungen oder Dropbox-/Nextcloud-/Syncthing-/OneDrive-Konfliktkopien (`*conflicted copy*` / `*In Konflikt stehende Kopie*`) warnt ein Banner und öffnet den **Konflikt-Vergleichsdialog** (`ConflictDialog.svelte`) mit Zeilen-Diff und sicherem Archivieren der anderen Fassung unter `versions/`.

Beide Netze gelten auf dem iPad für dieselben Ordner. Das Intervall und die Anzahl der Backups stellt man dort ein. Das iPad schreibt keine Agenten-Änderungen; es kann eine Kopie zurückholen, die der Mac-Agent schon in den Ordner gelegt hat.

---

## iPad

Schreibhost für einen Projektordner, den man auswählen kann (Dropbox eingeschlossen). Derselbe Serializer wie auf dem Mac.

**Kann:** Projekt öffnen, aus Vorlage oder Preset anlegen, schließen. Kapitel bearbeiten, Ordner und Bilder, Kapitel (`#include`) und Kommentare. **In-Process Typst-0.15.1-Live-PDF-Vorschau** (komplett offline mit gebündelten OFL-Fonts & `@preview`-Packages, Einzel-/Doppelseite, Vorschau-Zoom, Klick im PDF → Sprung zur Textstelle, Auto-/Manuell-Modus) sowie **PDF-Export** direkt in den Projektordner. Versionen anlegen, lesen, bearbeiten, umbenennen, löschen, zur Hauptfassung machen. Suchen und Ersetzen **im offenen Kapitel und im gesamten Projekt** (`Cmd+Shift+F`, `style.typ` bleibt geschützt), Querverweis, `@` aus den `.bib`-Dateien inklusive `zotero.bib`. PDFs im Projekt öffnen, auch unter `sources/`. Einen Zotero-PDF-Ordner einmal wählen und die verknüpfte PDF daraus öffnen, ohne sie nach `sources/` zu kopieren; der Abgleich ist der Dateiname aus `zotero.bib`. Auto-Backups und die letzte KI-Änderung. Menüknopf mit denselben Namen wie die Mac-Menüleiste, soweit die Aktion hier läuft.

**Kann nicht:** DOCX-/Druck-/Web-Export, In-App-Chat, Design-Werkzeuge (`style.typ` bleibt unangetastet), eine Better-BibTeX-Datei beobachten. Die Bibliothek verknüpft man auf dem Mac. Das iPad liest die `zotero.bib`, die schon im Projekt liegt.

---

## Lizenz

**Kostenlos für alle, inklusive Unternehmen.** Kein Key, kein Account, kein „privat oder geschäftlich“.

- **Erlaubt:** die App nutzen (auch kommerziell); den Quelltext lesen, prüfen und für den eigenen Gebrauch bauen.
- **Nicht erlaubt:** Penwright weitergeben; Code aus diesem Repo in ein anderes Projekt, Produkt oder einen Fork übernehmen.

Rechtstext: [`LICENSE.md`](../LICENSE.md) (PolyForm Strict 1.0.0 plus zusätzliche Erlaubnisse). Gebündelte Typst-Packages und Fonts behalten ihre eigenen Lizenzen (`THIRD_PARTY_LICENSES.md`). Code-PRs werden nicht angenommen (`CONTRIBUTING.md`).

Der In-App-Chat auf dem Mac rechnet über das **Cursor-Abo** der nutzenden Person ab, nicht über Penwright.

---

## Was die Mac-App kann

**Schreiben.** WYSIWYG (TipTap/ProseMirror) mit Typst-Knoten: Überschriften mit echter `h1`–`h6`-Hierarchie, Mathe, Bilder, Tabellen inklusive `#figure(table(...), caption: [...]) <label>` mit bearbeitbarer Tabellenunterschrift & Label, Live-`#outline()`-Inhaltsverzeichnis-Karte, ruhige Zitate im Fließtext (`@key` + `#cite`-Formen `prose`/`year`/`author` aus `.bib` formatiert), ruhige Querverweise, hochgestellte Fußnoten (`¹`) mit Tooltip & Klick-Popup, verankertes Link-Popover (`Cmd+K` & Toolbar statt `window.prompt`), Inline-Kommentare (`//`, `/* */`), Termlisten (`/ Begriff: Definition`), Magazin-Bausteine, projekt-eigene `#let`-Makros als Karten mit Formular sowie optisch beruhigte Rohblöcke für echte Typst-Konstrukte. Suchen & Ersetzen im Kapitel arbeitet ProseMirror-nativ auch über Inline-Formatierungen hinweg (inkl. Groß-/Kleinschreibung, Ganzes Wort und Vorausfüllung aus der Auswahl); die Statusleiste zeigt ein Klick-Popover für Wörter, Zeichen (mit/ohne Leerzeichen), Absätze, Lesezeit und ein optionales Wortziel mit Fortschrittsbalken; eingefügtes HTML aus Word/Google Docs/Web wird automatisch von Inline-Stilen bereinigt (`pasteClean.ts`) und typografische Kürzel (`-- ` → `– `, `...` → `…`) laufen direkt im Editor. Live-PDF (pdf.js), Einzelseite oder Doppelseite. Kommentare, Projekt-Suche, Outline mit Drag-to-Reorder. UI Englisch/Deutsch.

**Design.** Themes, Paletten, Layouts, gebündelte OFL-Fonts, parametrische Design-Elemente, Kapitel-Looks. Jede Design-Änderung wird vor dem Behalten kompiliert und bei Fehler zurückgerollt (`shared/safeApply.ts`, App und MCP). Der Style-Guard (`shared/styleWrite.ts`) schützt sowohl handgeschriebene `style.typ`-Dateien als auch eigene Design-Module unter anderem Namen (`design.typ`, `template.typ`, …) sowie außerhalb von `penwright:custom` angehängte Top-Level-Makros vor versehentlichem Überschreiben.

**Export.** PDF (wie die Vorschau), Druck-PDF (Beschnitt, Schnittmarken, Bund), DOCX, HTML (eine Seite oder Magazin-Mini-Site). Markdown-Import. Zitierstil **DGPs** (`deutsche-gesellschaft-für-psychologie`) steht in den Dokumenteinstellungen. Die Projektvorlage **Hausarbeit** setzt das SRH-Deckblatt, Arial, die Ränder 2,5/2/4/2 cm und diesen Stil. Ohne `style.json` liest der DOCX-Export Schrift, Ränder und Zeilenabstand aus den `#set`-Regeln. Das Deckblatt bleibt ohne Seitenzahl, der Text beginnt bei 1. Der DOCX-Export übernimmt jetzt außerdem echte Word-**Kopf- und Fußzeilen** (`pageHeader`/`pageFooter` inkl. lebendiger `STYLEREF`-Felder für `{chapter}`/`{section}` und `#h(1fr)`-Rechts-Tab), **native Word-Randkommentare** für offene Projekt-Kommentare aus `comments/` (App und MCP), **klickbare interne Querverweise** (`Bookmark` + `InternalHyperlink` für Überschriften, Tabellen, Abbildungen, Gleichungen) sowie **proportionale Tabellen-Spaltenbreiten** (`columns: (1fr, 3fr)` etc.) samt Tabellen-Farbpalette aus `style.json`. DGPs-Kurzzitate (mit Seite) und das Literaturverzeichnis folgen dem PDF. Das Inhaltsverzeichnis ist ein Word-Feld mit bereits eingetragenen Zeilen, weil Word Online ein leeres Feld nicht berechnet. Abgesichert durch `scripts/docx-corpus-test.mts` über alle 33 Presets.

**Quellen.** Direkte Anbindung an **apROPos** (`references.bib` mit `file`-Feld + `apropos-dossier.md`, ganz ohne Zotero) oder verknüpfte Better-BibTeX-Datei (`zotero.bib`), die der Mac beobachtet, solange die App läuft. `@` fragt nach der Seite (`@key[S. 12]`). PDF öffnen folgt dem `file`-Feld in jeder Projekt-`.bib` (`references.bib` / `zotero.bib`), dann dem optionalen Anhangordner, dann der lokalen Zotero-Schnittstelle, dann `sources/`. Auf dem iPad entfällt die lokale Schnittstelle; es zählt der Dateiname in dem einmal gewählten Ordner. `penwright_search_sources` durchsucht alle Paper der Projekt-`.bib`-Dateien, auch ohne Zitat im Text; `penwright_read_source` liest die Fundstelle. Der Textindex liegt unter `.penwright/source-index/`.

**Optik (Mac und iPad-Oberfläche).** Dieselbe Suite wie Sprechblatt und apROPos: Schreibtisch `#f1f2f5`, Seitenleiste `#f8f8fa`, Papier weiß, Tinte `#18181b` / `#52525b` / `#71717a`, Radien 8/12/16. Fokusfarbe Penwright ist Orange `#c2410c` (Hover `#9a3412`, Fläche `#fff7ed`). Toolbar, Startbildschirm und Seitenleiste nutzen Lucide. Auf dem Mac startet der Editor in der **Satz-Ansicht**: zentriertes Papierblatt auf `--desk-bg` (Breite & Ränder aus `layout.paper`/`margin`), Live-Design-Spiegel aus `style.json` (bzw. per `styleInference` aus handgeschriebener `style.typ`) inkl. gebündelter OFL-Schriften und Kapitel-Look sowie dezenter Typst-Seitenzahl-Marker (`S. X`) aus dem kompilierten PDF am linken Blattrand. Ein Klick in der Statusleiste (`Satz-Ansicht` / `Manuskript`) schaltet jederzeit zurück auf die schlichte, durchgehend weiße Schreibfläche (Standard auf dem iPad).

**KI — Chat in der App (nur Mac).** `@cursor/sdk` **1.5.2** im Main-Prozess (`src/main/cursorAgentHost.ts`). Der Renderer importiert das SDK nie. **Ansicht → Chat** (`Cmd+J`). Einheitliche, abgerundete Composer-Karte im Antigravity-Stil mit automatisch mitwachsendem Eingabefeld, schwebendem `@`-Menü, integriertem `+`/Modus-Modell-Pill, Kontext-Zusammenfassen-Icon und rundem Senden-/Stopp-Button. Anmeldung unter Einstellungen → Cursor. Mehrere Chats pro Projekt unter `<projekt>/.penwright/cursor-agent/`.

Der Antworttext kommt tokenweise und wird als Markdown gezeichnet (Überschriften, Listen, Zitate, Tabellen, Code, fett, kursiv, Links). **Kontext zusammenfassen** ruft `agent.summarize()` auf. Fehlschlag lässt den Verlauf stehen. Eine gekürzte Abschrift wird als Fallback bezeichnet, nicht als volle Zusammenfassung. Reißt die Verbindung ab, steht im Chat „Neuverbinden“.

Rückfragen laufen über das eigene Werkzeug `ask_user`. Das eingebaute `askQuestion` lehnt das lokale SDK ab. Der Lauf wartet, bis im Chat geantwortet wird. Stopp bricht die Frage ab.

Dateiwerkzeuge des Agenten (Lesen, Schreiben, Ersetzen, Suchen) gehen durch `src/main/draftFs.ts`. Lesen kommt von der Platte. Schreiben und Löschen bleiben im Speicher und werden erst nach einem erfolgreichen Lauf übernommen. `.git`, `node_modules` und `.penwright` werden nicht geschrieben. Die 65 MCP-Werkzeuge, vor allem Design, schreiben weiter direkt. Die Regel `.cursor/rules/penwright-chat.mdc` wird beim Öffnen des Chats neu geschrieben und sagt dem Agenten: Manuskript über die Dateiwerkzeuge, Design über MCP, Entscheidungen über `ask_user`, keine Shell.

Geladen werden die Projektregeln (`settingSources: ['project']`), nicht `~/.cursor/mcp.json`. Shell und Unter-Agenten sind aus. Auto-Review ist an, die Sandbox aus, damit das MCP-Binary und die Websuche laufen. Kein Cloud-Agent. Der iPad-Host hat diesen Chat nicht.

**KI — externe Hosts.** MCP-Server, 65 Tools. `penwright_save_version` legt eine benannte Kapitelfassung unter `versions/` ab. Wiederherstellen tauscht sie mit der lebenden Datei. Beim Start schreibt Penwright sich nach **`~/.cursor/mcp.json`** und kopiert das gebündelte MCP-Binary. Claude Code optional (Hilfe → MCP-Verbindung). Claude Desktop eigener Wizard.

---

## Stack

| | |
|---|---|
| Mac | Electron 41 · electron-vite 5 · Svelte 5 (Runes) |
| iPad | Tauri 2 · dieselbe Svelte-Oberfläche · Ordnerfreigabe · In-Process Typst **0.15.1** (`typst` + `typst-pdf` Crates, offline) |
| Editor | TipTap / ProseMirror 3 · CodeMirror 6 · pdf.js 5 |
| Satz | gebündeltes Typst **0.15.1** (CLI auf Mac, In-Process Rust auf iPad), 24 Packages, 7 OFL-Familien (meist variabel) |
| Persistenz | electron-store (`penwright-settings`) auf dem Mac + projektlokales `.penwright/` und `versions/` |
| MCP | `@modelcontextprotocol/server` 2.0.0 · Zod 4 · Bun-Binary + Node-esbuild-Fallback |
| In-App-Agent | `@cursor/sdk` **1.5.2** · Host `src/main/cursorAgentHost.ts` · Entwurf `src/main/draftFs.ts` · UI `ChatPanel.svelte` |
| Hosts | In-App-Chat (Mac) · Cursor IDE · Claude Desktop · Claude Code |

---

## Tests

`npm test` ist das Gate vor jedem Commit und in `package:{mac,win,linux}` (~2 min):

`check:mcp` → `typecheck` (0 Fehler, 0 Warnungen) → Unit (Round-Trip inkl. URL-/Raw-/Math-/Kommentar-Härtung, iPad-Host inkl. Pre-Restore-Safety-Backup, Makros, HTML, DOCX-Magazin + DOCX-33-Preset-Korpus, Easy-Writing-Import, Chat-Allowlist, Zotero-PDF, …) → DOM-Popups → Korpus-Round-Trip → Pixel-Gate → MCP-E2E (inkl. Style-Guard).

Die Round-Trip-Baseline ist leer. Das Pixel-Gate hasht **Pixel**, nicht PNG-Bytes, und ignoriert System-Fonts. Korpus zeigt auf echte Projekte außerhalb des Repos (`penwright.corpus.json`, git-ignoriert).

---

## Distribution

- **macOS / Apple Silicon:** **0.22.0**, Developer ID `Rene Jesser (3LAHNFWNT3)`, nicht notariert (`mac.notarize: false`). DMG: `release/Penwright-0.22.0-arm64.dmg`. WYSIWYG-Satz-Ansicht mit Papierblatt-Satzspiegel, Live-Design-Spiegel (inkl. gebündelter OFL-Fonts) und echten PDF-Seitenmarkern, verankertes Link-Popover, mark-übergreifendes Suchen & Ersetzen, Dokumentstatistik mit Wortziel, bereinigtes HTML-Paste, verbesserter DOCX-Export (Kopf-/Fußzeilen, Kommentare, Querverweise, Tabellenbreiten), einheitlicher Verlauf (**Fassungen** | **Auto & KI**), gehärtete Style-/Backup-Guards sowie Dropbox-/Cloud-Sync-Konflikterkennung & Vergleichsdialog. Erststart über Rechtsklick → Öffnen.
- **iPad:** **0.22.0** (`online.penwright.ipad`, Entwicklungsprofil, Team `3LAHNFWNT3`, installiert auf dem gekoppelten **iPad Air 11 RJ**) inkl. **In-Process Typst-0.15.1-Live-PDF-Vorschau** (offline mit gebündelten OFL-Fonts & `@preview`-Packages), PDF-Export in den Projektordner, projektweiter Suche (`Cmd+Shift+F`), Klick-im-PDF-Sprung und Dropbox-/Cloud-Sync-Konflikt-Handling. Kein App-Store-Paket. Der DMG ist nur der Mac. Chat, Design-Studio und der Schreibbaum bleiben auf dem Mac. Beim ersten Start muss der Entwickler auf dem Gerät vertraut werden: Einstellungen → Allgemein → VPN und Geräteverwaltung.
- **Windows:** verdrahtet, auf echtem Gerät **nicht** verifiziert.
- **Linux:** AppImage-Pfad existiert; Claude-Desktop-Wizard n/a.
- Kein Auto-Updater. Domain `penwright.online` ist kanonisch, aber noch nicht registriert. Handbuch liegt in der App (`handbook.md` / `handbuch.md`).

---

## Noch offen

Nicht hier pflegen — in [next-steps.md](next-steps.md):

- Domain + Impressum + SBOM
- Windows auf echtem Gerät
- Anwaltliches Gegenlesen der Lizenz (PolyForm Strict unverändert; Zusätze stehen nur in `LICENSE.md`)
- iPad: App-Store-Paket (In-Process-Live-PDF-Vorschau, PDF-Export und Projekt-Suche sind implementiert)

---

## Dokumente

| Datei | Inhalt |
|---|---|
| [CLAUDE.md](../CLAUDE.md) | Architektur, Parität App↔MCP, Konventionen |
| [README.md](../README.md) | Produkt, Versionen, iPad, Lizenz |
| [handbook.md](handbook.md) / [handbuch.md](handbuch.md) | Nutzer-Handbuch (in der App) |
| [mcp-server.md](mcp-server.md) | MCP-Tools |
| [next-steps.md](next-steps.md) | Offene Arbeit |
| [done/](done/) | Abgeschlossene Pläne |
| [handover.md](handover.md) | Session-Handover (Historie) |
