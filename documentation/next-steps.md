# Penwright Desktop — Next Steps bis zum Release

> **Stand:** 2026-12-22 · App **0.23.0** · `MCP_SETUP_VERSION` **0.46.0** · gebündeltes Typst **0.15.1** · MCP **65 Tools**
>
> **Was hier drinsteht:** ausschließlich noch offene Arbeit. Das *was und warum* der Veröffentlichung steht in **[done/release-strategy.md](done/release-strategy.md)** (Historie; das Preismodell darin gilt nicht mehr — die App ist kostenlos für alle). Der aktuelle Codestand: [project_status.md](project_status.md) + [CLAUDE.md](../CLAUDE.md). Session-Historie: [handover.md](handover.md).

---

## 🔑 AKTUELLES ARBEITSZIEL (seit 2026-08-03): veröffentlichen

**Die Kernschleife ist zu.** Das Arbeitsziel der Sessions 43–46 — „Penwright schreibt beim Öffnen-und-Speichern Dinge um, die es nicht umschreiben darf" — ist abgearbeitet: `scripts/roundtrip-corpus-baseline.json` steht auf **0 Einträgen**, und das Pixel-Gate vergleicht bei jedem `npm test` 39 Projekte über gerenderte Seiten. Das Editor-Ziel der Sessions 47–48 — „benutzbar ohne Typst zu schreiben" — ist im laufenden Programm bestätigt.

Was jetzt oben liegt, ist überwiegend **nicht mehr Code**.

### 1. Der Startbahn-Block aus [release-strategy.md](done/release-strategy.md) §10 ⭐

Nicht-technisch, aber blockierend. Dort gepflegt, hier nur verlinkt, damit es nicht zweimal gepflegt wird:

- [x] ~~Preis final entscheiden~~ — entfallen: die App ist kostenlos für alle, inklusive Unternehmen (siehe [release-strategy.md](done/release-strategy.md) Banner)
- [ ] `penwright.online` registrieren + DPMA/EUIPO-Recherche
- [ ] Die Lizenzwahl anwaltlich gegenlesen lassen — **PolyForm Strict 1.0.0 unverändert**, keine Zusätze mehr (release-strategy §3 hat die beiden geplanten Rider verworfen: Strict tut das ab Werk und ist von Lizenzanwälten geschrieben)
- [x] ~~`CONTRIBUTING.md`~~ — in `9542ec1` angelegt (keine Code-PRs, damit das Copyright ungeteilt bleibt)
- [ ] CycloneDX-SBOM + mitgelieferte Lizenztexte prüfen
- [ ] Drei Bildschirmaufnahmen (§6 dort — die wirksamsten acht Stunden im Plan)
- [ ] Impressum + Datenschutzerklärung
- [ ] **Tor am 2026-08-24:** zwanzig Gespräche, ≥6 schriftliche Zusagen

> ⚠️ `package.json` steht bereits auf `"license": "SEE LICENSE IN LICENSE.md"`, `LICENSE.md` und `LICENSE-PolyForm-Strict-1.0.0.md` liegen im Repo. Die Tür „nichts permissiv Lizenziertes ist je veröffentlicht" ist damit noch zu — **vor dem ersten öffentlichen Push prüfen**, dass sie es bleibt. Das MIT-Badge und die Zeile „MIT © René Jesser" im `README.md` waren die zweite offene Stelle und sind in Session 48 korrigiert.

### 2. Windows — der einzige technische Launch-Blocker

- [ ] **Auf echtem Gerät verifizieren.** Das Scaffolding steht (`platformBinary()`, `%APPDATA%`-Pfade, `build:mcp-binary:win`, `fetch:typst -- --win`), aber nichts davon ist je auf Windows gelaufen. Die ersten Fehlerberichte kämen sonst von Fremden und wären nicht reproduzierbar.
- [ ] **`extraResources` filtert auf `typst-*`** und kopiert damit **jede** vorhandene Compiler-Binary in **jeden** Build (~45 MB pro Plattform). Zusammen mit der Verifikation anfassen.
- [ ] **Signaturschiene klären.** Azure Trusted Signing ist seit 2025-04-02 auf US-/kanadische Organisationen mit ≥3 Jahren Historie beschränkt. Bleibt ein OV-Zertifikat mit Hardware-Token; [Certums Open-Source-Schiene](https://shop.certum.eu/code-signing.html) ist die günstigste — **aber an Open-Source gebunden, und ob PolyForm Strict deren Prüfung besteht, ist offen.** Dort anfragen, bevor Windows geplant wird.

### 3. Finales QA

- [ ] **Reale 100-Seiten-Thesis** plus Design-Fälle (Broschüre, CV, Magazin-Doppelseite).
- [ ] Die im Handover §5 gelisteten **ungeprüften Ecken**: Document-Settings, Kapitel hinzufügen, Bild-Drag-and-Drop, Verlaufs-Hub, Attached Lists.

### 4. Schutzarbeit (erledigt am 2026-12-14)

Aus dem Guard-Audit der Session 48 — alle drei Lücken sind jetzt geschlossen und in `style-guard-test.mts` / `ipad-host-test.mts` abgesichert:

- [x] **Nicht-`style.typ`-Designs schützen:** `findImportedHandwrittenDesign` in `src/shared/styleWrite.ts` erkennt handgeschriebene Design-Module unter anderem Namen (`#import "design.typ": *` etc.) und verweigert `planStyleWrites` / `isDesignAdopted`.
- [x] **Angehängte Top-Level-Makros schützen:** `isHandwrittenStyle` prüft zusätzlich zur Zeile-1-Markierung auf fremde Top-Level-`#let`/`#show`/`#set`/`#import`-Regeln außerhalb von `penwright:custom` (alle 33 Presets bleiben ohne False Positives verwaltbar).
- [x] **`project:applyBackup` mit Sicherheits-Snapshot:** Mac (`ipcHandlers.ts`) und iPad (`recovery.ts`) sichern vor jedem Restore automatisch den aktuellen Stand (inkl. ungespeicherter Editor-Änderungen).

### 5. DOCX-Export (weitgehend erledigt am 2026-12-14)

- [x] **Kopf-/Fußzeilen** (`pageHeader`/`pageFooter` inkl. `STYLEREF` und `#h(1fr)`-Tab), **native Word-Kommentare** aus `comments/`, **klickbare interne Querverweise** (`Bookmark` + `InternalHyperlink`), **Tabellenbreiten** (`columns: (...)` → DXA) und **Farb-/Padding-Treue** gegen `style.json`.
- [x] **DOCX-Korpus-Test (`scripts/docx-corpus-test.mts`)** über alle 11 kuratierten Presets in `npm run test:unit`.
- [ ] Optional noch offen: manuelle Sichtprüfung komplexer Spaltenlayouts (`#columns`) und Bild-Textumfluss in Word Desktop & LibreOffice.

---

### Erledigt und abgehakt — nicht neu aufmachen

- [x] **Round-Trip-Treue am echten Korpus** (Sessions 44–46). Baseline auf **0**; Pixel-Gate `scripts/compile-corpus-test.mts` läuft in `npm test`.
- [x] **Typst 0.15.1** gezogen **und** provisioniert (`scripts/fetch-typst.mjs`, `TYPST_VERSION` als einzige Wahrheit). Vorher lieferte jeder Nicht-arm64-Mac-Build **gar keinen** Compiler aus.
- [x] **`typst-syntax` bewertet, nicht gebaut.** Verlustfreier CST, 214 KB als WASM, einziger Blocker die eigene CSP. Verdikt: der Modus-Stack war die billige Hälfte mit fast demselben Effekt. Zahlen im Anhang des alten Handovers.
- [x] **Editor ohne Typst-Kenntnisse** (Sessions 47–48): Baustein-Katalog aus den `#let`s des Projekts, Karten mit Formular, editierbare Tabellen, Namen für alle Raw-Blöcke — von René im laufenden Programm bestätigt.
- [x] **Lizenzumbau** (`9542ec1`): keine Testphase, keine Sperre, kein Feature-Gate. Siehe [release-strategy.md](done/release-strategy.md) §9.
- [x] **MCP-Umbau + Parität** (Blöcke 1–4) inkl. adversarialem Nach-Audit. [app-mcp-parity.md](app-mcp-parity.md).
- [x] **„Können wir die 66 MCP-Tools reduzieren?"** — gemessen und verworfen. 15 Autorenaufgaben, **0 Fehlgriffe**, $1,36. [mcp-eval-results.md](eval-transcripts/mcp-eval-results.md).
- [x] **Web-Export „Editorial Web Pack"** — Phasen 0/A/B/C/D/E, seit v0.10.0/v0.11.0 ausgeliefert. (Der Branch `feat/web-export` existiert noch, ist aber vollständig in `main` enthalten — `git log main..feat/web-export` ist leer. Die Notiz „nicht gemergt" stand seit v0.10.0 falsch in den Dokumenten.)
- [x] **Print-Export** (Beschnitt, Schnittmarken, Bundzuwachs, dpi-Preflight) + 2-up-Vorschau + `spread-image`. [print-export-plan.md](done/print-export-plan.md).
- [x] **Erste DOM-Testsuite** (`scripts/popup-dom-test.mts`, Gate-Glied `test:dom`) — schließt die Schicht, in der die schwerste Regression der Session 48 saß.
- [x] **In-App-Cursor-Chat entfernt → MCP-first (2026-12-22):** `@cursor/sdk`, `cursorAgentHost`, `draftFs`, `ChatPanel` und Cursor-Login sauber aus App und Packaging entfernt; Rechtsklick → **Für KI markieren (MCP)** pinnt direkt für `penwright_get_selection` (Antigravity, Claude Desktop, Claude Code, Cursor). Kein `asarUnpack`/Native-SDK-Signier-Ballast mehr.
- [x] **Konsolidierung & Verschlankung (2026-12-22):**
  - Sidebar von 5 auf **3 klare Reiter** gestrafft (**Dokument** mit klappbarer Gliederung/Kapiteln/Dateien via `DocumentPanel.svelte` | **Kommentare** | **Verlauf**).
  - Zwei getrennte MCP-Dialoge (`McpSetupWizard` + `McpConnectionDialog`) zu **einem einheitlichen MCP-Verbindungsdialog** mit **Antigravity**, **Claude Desktop**, **Claude Code**, **Cursor** und generischem JSON-Snippet zusammengeführt; beim App-Start werden nur bereits konfigurierte Hosts aktualisiert (kein stilles Anlegen von `~/.cursor/mcp.json`).
  - Einstellungen klar in **App** (Sprache, Vorschau, Auto-Backup-Intervall/-Aufbewahrung/KI-Snapshots) vs. **Dokument** (Sprache, Zitierstil) gegliedert.
  - Kapitel-Suche (`Cmd+F`) und Projekt-Suche (`Cmd+Shift+F`) per **Kapitel | Projekt**-Umschalter direkt gekoppelt.
  - **Web-Export (HTML)** und **Easy-Writing-Sonderpfad** (`.penwright/typeset`, `project.yaml`) sauber entfernt.
  - Mitgelieferte Presets von 33 auf **11 kuratierte Schreib-Presets** gestrafft (`src/ipad/bundledPresets.json` von 524 KB auf 148 KB reduziert).
- [x] **Schreib- & Abgabe-Werkzeuge (2026-12-22):**
  - **Projektweite Gliederung & Gesamtwortzahl/-ziel (`shared/projectOverview.ts`):** `OutlinePanel` schaltet bei Mehrkapitel-Projekten zwischen **Kapitel | Dokument** um (Klick öffnet Kapitel & springt zur Überschrift); Statistik-Popover + Statusleiste zählen alle `#include`-Kapitel zusammen mit projektweitem Wortziel.
  - **Quellen- & Literatur-Sektion (`SourcesPanel.svelte`, `shared/citationUsage.ts`):** einklappbar im Dokument-Reiter (`.bib`-Suche, Filter Alle/Zitiert/Ungenutzt, Zitier-Zähler mit Backlink-Sprung, Direkt-Zitieren am Cursor, PDF öffnen).
  - **Export-Preflight (`shared/exportPreflight.ts`, `ExportDialog.svelte`):** automatische Prüfung vor PDF- und DOCX-Export auf fehlende `@`-Zitate/Querverweise, fehlende Bilddateien und offene Kommentare mit Klick-Sprung zur Fundstelle.
  - **Tabellen- & Abbildungs-Feinschliff (`tableParams.ts`, `typstTable.ts`, `typstImage.ts`, `deserializer.ts`/`serializer.ts`):** Spalten-Ausrichtung, Spaltenbreiten und akademische Buchtabellen-Linien im Tabellen-Zahnrad; schwebendes Bild-Popover (ohne Full-Window-Backdrop) mit Breiten-Slider, Presets, Ausrichtung, `#figure`-Unterschrift & `<fig:...>`-Label inkl. DOCX-Caption/Bookmark-Export.
  - **iPad Satz-Ansicht (Styled Sheet):** `style:get` + `section:context` (read-only) + lazy gebündelte OFL-Fonts (`typst_read_bundled_font` in `src-tauri/src/lib.rs`) + Statusleisten-Toggle **Satz-Ansicht | Manuskript** jetzt auch auf dem iPad. Abgesichert durch `scripts/writing-tools-test.mts`.
- [x] **Einheitlicher Verlauf & Cleanup (2026-12-14):** Kapitelversionen, Auto-Backups und KI-Snapshots in **einer** Oberfläche im Projekt-Reiter (**Fassungen** | **Auto & KI**) gebündelt; `HistoryDialog.svelte` sowie ungenutzte Komponenten (`VersionDetail.svelte`, `MacOnlyNote.svelte`) und 4 tote CSS-Selektoren entfernt (`svelte-check`: 0 Fehler, 0 Warnungen).
- [x] **Parser-Härtung (2026-12-14):** `splitIntoBlocks` / `scanLine` in `deserializer.ts` und `markupComments.ts` schützen jetzt gegen URLs (`http://`/`https://`) in `[...]`, halboffene Mathe-Intervalle (`$x in [0, 1)$`), einzeilige ```` ```...``` ````-Raw-Spans, verschachtelte `/* /* */ */`-Kommentare, mehrzeilige Strings und Inline-Code mit `//`.
- [x] **Basic-Schreibergonomie (2026-12-14):** Verankertes Link-Popover (`Cmd+K`/Toolbar), mark-übergreifendes Suchen & Ersetzen (`Aa`/Ganzes Wort + Auswahl-Vorausfüllung), Dokumentstatistik mit Wortziel-Popover in der Statusleiste, bereinigtes HTML-Paste (`pasteClean.ts`) und typografische Kürzel (`-- ` → `– `, `...` → `…`). Bewusst ohne Fokus-Modus.
- [x] **iPad In-Process Live-PDF & Projekt-Suche (2026-12-14):** `typst 0.15.1` + `typst-pdf 0.15.1` + gebündelte OFL-Fonts & `@preview`-Packages direkt im Tauri-iOS-Prozess (`src-tauri/src/typst_world.rs`, `src/ipad/compiler.ts`, `src/ipad/search.ts`), inklusive WKWebView-pdf.js-Main-Thread-Engine in `PdfPreviewPanel.svelte`, PDF-Export in den Projektordner, Klick-im-PDF-Sprung und projektweiter Suche (`Cmd+Shift+F`).
- [x] **Dropbox- & Multi-Device-Sync-Handling (2026-12-14):** Temp-PDFs (`typstCompiler.ts`) ins `os.tmpdir()` verlagert (kein Dropbox-Sync-Rauschen mehr beim Tippen), Erkennung & Vergleichs-/Auflösungs-Dialog (`cloudConflicts.ts`, `cloudSync.ts`, `ConflictDialog.svelte`) für Dropbox-/Cloud-Konfliktkopien (DE/EN/Syncthing/OneDrive) sowie Live-Sync-Konflikte auf Mac **und** iPad inkl. iPad-Vordergrund-Auto-Reload & Pre-Write-Guard (`scripts/cloud-sync-test.mts`).

**Was bewusst asymmetrisch bleibt** (App ↔ KI) steht in [CLAUDE.md](../CLAUDE.md) → „App ↔ MCP parity" und ist **keine** offene Arbeit: engere Export-Sandbox der KI · einseitiger Zustandskanal · echte Fremd-Locks bleiben harte Ablehnung · kein Compile-Verify vor gewöhnlichen Textänderungen · zwei Undo-Systeme.

---

## 0. Was unterhalb dieser Zeile steht

Referenzmaterial, kein Arbeitsplan: Security-Befunde niedriger Priorität, teilweise Implementiertes, Build- und Distributionsnotizen, Handbuch-Hosting.

> ⚠️ **§3.3 (Firebase Hosting) und der alte Release-Sprint sind überholt.** Vertrieb und Kanäle entscheidet [release-strategy.md](done/release-strategy.md) §5/§6: Binaries frei herunterladbar, macOS + Linux zum Start, Windows verschoben, kein Auto-Updater. Die Build-Kommandos in §3.5 gelten weiter.


---

## 1. Security-Audit — verbleibende Befunde (niedrige Prio)

> Phase 1 (Session 6) + Phase 2 (Session 8) sind abgeschlossen — Inventur in [project_status.md](project_status.md) unter „Security".

| Befund | Datei | Beschreibung |
|--------|-------|--------------|
| PostMessage ohne Origin-Check | `src/editor/lib/ipcAdapter.ts:40` | Nur relevant im VS Code Extension-Kontext, nicht in Electron |
| Settings ohne Schema-Validierung | `src/main/ipcHandlers.ts` | Geringe Angriffs-Flaeche, da nur interne IPC ueber Preload-Whitelist erreichbar |
| 4× `innerHTML`-Nutzung | `src/editor/lib/` | TipTap-interne Nutzung, nicht user-kontrolliert |

Optional vor 1.0; nicht launch-blocking.

---

## 2. Teilweise implementiert

| Feature | Status | Was fehlt |
|---------|--------|-----------|
| Find/Replace (Single-File) | ✅ ProseMirror-nativ über Inline-Marks hinweg (inkl. Aa / Ganzes Wort / Auswahl-Vorausfüllung) | — |
| i18n / Lokalisierung | ✅ vollständig (EN + DE, zur Laufzeit umschaltbar) | — |

---

## 3. Build & Distribution

### 3.1 Build-Scripts (aktueller Stand in package.json)

```bash
npm install                              # einmalig Dependencies installieren

npm run dev                              # Dev-Server + Hot-Reload
npm run build                            # electron-vite build (Main + Preload + Renderer)
npm run build:mcp                        # esbuild MCP Server -> dist/mcp/server.mjs
npm run build:mcp-binary:all             # Bun-Standalone-Binaries (arm64 + x86)
npm test                                 # das Gate, laeuft auch in package:*
npm run package:mac                      # electron-builder --mac (DMG + ZIP)
npm run package:win                      # electron-builder --win (NSIS)
npm run package:linux                    # electron-builder --linux (AppImage + deb)
```

`npm test` = `check:mcp` → `typecheck` → `test:unit` → `test:dom` → `test:corpus` →
`test:compile:corpus` → `test:mcp`. **`test:dom` startet ein headless Electron-Fenster**
und ist ohne Electron ein Fehlschlag, kein stiller Skip (`--allow-skip`, wenn wirklich
gemeint). Nach jeder Änderung an `server.ts` **oder an geteiltem Code, der in der Binary
landet**: `MCP_SETUP_VERSION` bumpen **und** `build:mcp-binary:all`.

Alle `dev`/`build`/`start` Scripts prefixen `unset ELECTRON_RUN_AS_NODE` — noetig wenn aus VS Code/Cursor Terminal gestartet (Terminal.app/iTerm2 haben das Problem nicht).

### 3.2 electron-builder Config (liegt in `package.json` unter `"build"`)

Bereits konfiguriert:

- `appId: com.penwright.desktop`, `productName: Penwright`
- macOS: `dmg`+`zip` Target, Hardened Runtime, Notarization ueber `electron-builder-notarize`, Identity `Developer ID Application: Rene Jesser (3LAHNFWNT3)`, Entitlements in `build/entitlements.mac.plist`
- Windows: NSIS-Installer
- Linux: AppImage + deb
- Extra-Resources: Typst-Binary aus `resources/bin/` wird pro Platform gebundelt, plus `documentation/penwright-logo.svg`

Fuer den ersten Release fehlt noch der `"publish"`-Block — siehe 3.4.

### 3.3 Distribution: Firebase Hosting

Auslieferung ueber Firebase Hosting — globales CDN, kostenloses SSL, Deploy via `firebase deploy`. Standardmaessig `*.web.app`-URL, Custom Domain optional spaeter.

```
User besucht penwright.online
  -> Klickt "Download"
  -> Laedt DMG von https://<penwright-projekt-id>.web.app/
  -> Installiert App

App prueft bei jedem Start (nach 5s, dann alle 4h):
  -> Fragt https://<penwright-projekt-id>.web.app/latest-mac.yml
  -> Vergleicht mit eigener Version
  -> Falls neuer: nativer "Update verfuegbar" Dialog -> Download + Install
```

**Firebase-Projekt einrichten (einmalig):**

```bash
npm install -g firebase-tools
firebase login

firebase init hosting
# - Use existing project: <penwright-projekt-id>
# - Public directory: releases
# - Configure as SPA: No
# - GitHub Auto-Deploy: No
```

`firebase.json` (MIME-Types fuer Electron-Artefakte):

```json
{
  "hosting": {
    "public": "releases",
    "ignore": ["firebase.json", "**/.*"],
    "headers": [
      { "source": "**/*.dmg", "headers": [
        { "key": "Content-Type", "value": "application/x-apple-diskimage" },
        { "key": "Cache-Control", "value": "public, max-age=3600" }
      ]},
      { "source": "**/*.zip", "headers": [
        { "key": "Content-Type", "value": "application/zip" },
        { "key": "Cache-Control", "value": "public, max-age=3600" }
      ]},
      { "source": "**/*.blockmap", "headers": [
        { "key": "Cache-Control", "value": "public, max-age=3600" }
      ]},
      { "source": "**/latest*.yml", "headers": [
        { "key": "Content-Type", "value": "text/yaml" },
        { "key": "Cache-Control", "value": "no-cache" },
        { "key": "Access-Control-Allow-Origin", "value": "*" }
      ]}
    ]
  }
}
```

`.firebaserc` (committen):

```json
{ "projects": { "default": "<penwright-projekt-id>" } }
```

`.gitignore` ergaenzen (Binaries nicht ins Repo, Manifest schon):

```
.firebase/
releases/*.dmg
releases/*.zip
releases/*.blockmap
releases/*.exe
releases/*.AppImage
```

### 3.4 Auto-Updater (electron-updater) — ⚠️ GESTRICHEN

> **Diese Variante wird NICHT umgesetzt.** Entscheidung: kein Auto-Update; neue
> Versionen via **Newsletter + manuellem Download** (siehe Handbuch → „Updates").
> Es gibt kein `electron-updater` im Projekt. Der folgende Abschnitt bleibt nur
> als Referenz, falls man die Entscheidung je revidieren will.

```bash
npm install electron-updater
```

`package.json` -> `build`-Block ergaenzen:

```json
"publish": {
  "provider": "generic",
  "url": "https://<penwright-projekt-id>.web.app"
}
```

electron-builder schreibt dann automatisch `latest-mac.yml` / `latest.yml` / `latest-linux.yml` mit SHA512 beim Build.

In `src/main/index.ts` einbinden:

```typescript
import { autoUpdater } from 'electron-updater';

app.whenReady().then(() => {
  // ... bestehender Code ...
  setTimeout(() => autoUpdater.checkForUpdatesAndNotify(), 5000);
  setInterval(() => autoUpdater.checkForUpdatesAndNotify(), 4 * 60 * 60 * 1000);
});
```

### 3.5 macOS Release-Workflow

**Voraussetzungen:**

```bash
export APPLE_ID="deine@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="3LAHNFWNT3"
```

**Release bauen + ausliefern:**

```bash
# 1. Version hochzaehlen in package.json

# 2. Clean-Build + Packaging
npm run build && npm run build:mcp && npm run package:mac

# 3. Output liegt in release/
#    Penwright-X.Y.Z.dmg              <- User-Download
#    Penwright-X.Y.Z.dmg.blockmap     <- Differential-Update-Map
#    Penwright-X.Y.Z-mac.zip          <- Update-Bundle fuer Auto-Updater
#    Penwright-X.Y.Z-mac.zip.blockmap
#    latest-mac.yml                  <- Updater-Manifest (Version + URL + SHA512)

# 4. Artefakte in releases/ kopieren + deployen
cp release/Penwright-*.dmg \
   release/Penwright-*-mac.zip \
   release/*.blockmap \
   release/latest-mac.yml \
   releases/

firebase deploy --only hosting

# 5. Verifizieren
curl -s https://<penwright-projekt-id>.web.app/latest-mac.yml | head -5
xcrun stapler validate release/Penwright-*.dmg

# 6. Git-Tag
git add package.json releases/latest-mac.yml
git commit -m "Release vX.Y.Z"
git tag vX.Y.Z
git push && git push --tags
```

### 3.6 Windows & Linux

```bash
npm run package:win        # release/Penwright-X.Y.Z-setup.exe + latest.yml
npm run package:linux      # release/Penwright-X.Y.Z.AppImage + latest-linux.yml
```

Windows: Code-Signing optional — ohne Signing zeigt SmartScreen eine Warnung. Fuer signierte Builds EV-Zertifikat (~200 EUR/Jahr) konfigurieren.

### 3.7 Custom Domain (optional, spaeter)

Firebase Console -> Hosting -> Add custom domain -> `releases.penwright.com` -> DNS-Records beim Provider. Danach `build.publish.url` in package.json auf neue Domain umstellen. **Wichtig:** Bestehende User behalten den alten `*.web.app`-Endpoint im Updater bis zum naechsten Update — beide Endpoints parallel laufen lassen, bis genug migrierte Versionen draussen sind.

---

## 4. Handbuch-Hosting

Die Handbuecher liegen im Repo unter [documentation/handbuch.md](handbuch.md) (Deutsch) und [documentation/handbook.md](handbook.md) (Englisch). Das sind die **Quellen der Wahrheit**.

### 4.1 Online-Hosting (jetzt OPTIONAL)

> Seit das Handbuch **in-app** ausgeliefert wird (§4.2), ist Online-Hosting
> **kein Launch-Blocker mehr** — nur noch nice-to-have (z. B. fuer SEO / direkte
> Links). Falls gewuenscht, nach `penwright.online/{de,en}/docs` deployen; die
> Markdown-Quellen sind dieselben wie unten.

### 4.2 In-App-Zugriff (✅ implementiert, Session „Handbuch-Viewer")

Das Handbuch ist **in die App gebundelt** — kein Internet noetig:

- `src/renderer/components/HandbookViewer.svelte` rendert `documentation/handbook.md`
  (EN) bzw. `handbuch.md` (DE) mit `marked`; `?raw`-Import via `@docs`-Alias
  (`electron.vite.config.mts`). EN/DE-Umschalter, externe Links via `app:openExternal`,
  In-Page-Anker scrollen.
- Einstiegspunkte: **Help-Menue → „User Guide"** (`menuBuilder` → `send('showHandbook')`)
  und **About-Dialog → „User Guide"** (setzt `uiState.showHandbook`).
- Die Markdown-Dateien im Repo sind die **Quelle der Wahrheit** und werden beim
  Build mitgebundelt.

### 4.3 Offline-Bundling (optional, fuer v1.1)

Falls Offline-Zugriff gewuenscht:

```json
// package.json -> build.extraResources
{
  "from": "documentation/handbuch.md",
  "to": "docs/handbuch.md"
},
{
  "from": "documentation/handbook.md",
  "to": "docs/handbook.md"
}
```

Im Renderer dann ein simpler Markdown-Viewer-Dialog (oder einfach `shell.openPath` auf die gebundelte Datei, welche dann im System-Default-Viewer aufgeht). Strategie: **primaer online**, bei Netzwerk-Fehler Fallback auf bundled.

### 4.4 Sprachwahl

Der In-App-Link zeigt aktuell statisch auf `/de/docs`. Sobald die UI-i18n eingefuehrt wird, soll die Sprachwahl an die UI-Sprache gekoppelt werden (User-Locale oder expliziter Toggle in Settings).

---

## 5. Release-Checkliste

### Phase 3.5: Design-Editor + Bundled Packages (pre-1.0 — Sessions 20–22, **komplett**)

> Spezifikation und Hintergrund: archiviert unter [done/design-editor-plan.md](done/design-editor-plan.md) und [done/third-party-licensing.md](done/third-party-licensing.md). Was unten als `[x]` markiert ist, wurde gebaut.

**Vorgelagert: Typst-Package-Bundling** (Session 20, 2026-05-17 — abgeschlossen)

- [x] Bundle-Liste finalisiert: 13 user-facing + 11 transitive Packages (`wrap-it`, `meander`, `cetz`, `fletcher`, `lilaq`, `drafting`, `droplet`, `codly`, `showybox`, `gentle-clues`, `glossarium`, `subpar`, `lovelace` + deren Deps)
- [x] LICENSE-Check pro Package, dokumentiert in [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) (auto-generiert per Audit-Script)
- [x] `resources/typst-packages/` Struktur, in `package.json` `extraResources` aufgenommen
- [x] `scripts/fetch-typst-packages.mjs` + `scripts/audit-bundled-deps.mjs` — failed bei Deny-List-Hit
- [x] Main-Process + MCP-Server: `--package-path` via `buildTypstCompileArgs()` und `TYPST_PACKAGE_PATH` env-Var (Wizard schreibt sie in Claude-Config)
- [x] `AcknowledgmentsDialog.svelte` + Hook im About-Dialog
- [x] TYPST_SKILL + PENWRIGHT_SKILL ergaenzt um Bundled-Packages-Sektion mit Code-Beispielen
- [ ] Bundle-Fonts (Inter, IBM Plex, JetBrains Mono, Crimson Pro, Libertinus, Spectral — alle OFL) — kommt in Phase B des [Design-Editors](done/design-editor-plan.md)
- [ ] **Einmalige Rechtsberatung** (DACH-Anwalt mit OSS-Erfahrung, ~30–60 min) — wegen cetz LGPL-3.0, vor dem ersten kommerziellen Release

**Phase A — Style Variables (Datenmodell + Settings-Dialog-Erweiterung)** (Session 21, 2026-05-17 — abgeschlossen)

- [x] `<project>/.penwright/style.json` Schema-Implementierung in `persistenceManager.ts` (`getProjectStyle` / `saveProjectStyle` / `hasProjectStyle`)
- [x] `src/shared/styleParser.ts` — JSON → Typst-Preamble Generator (`generateStyleTypst`), `ensureStyleInclude`, `detectStylePreambleConflicts` für Migrations-Warnung
- [x] `SettingsPanel.svelte` Erweiterung: Tab-Bar (Style/Document), Color-Picker (5 semantische Slots: primary/accent/text/background/muted), Font-Dropdowns (body/heading/code), Scale-Inputs (base/leading), Layout-Picker (paper/margin/columns), Heading-Tuning (H1/H2 Size/Weight/Color-Slot/Margin-Top)
- [x] Live-Preview-Pipeline: `style:save` IPC schreibt `style.typ` + sichert `#include "style.typ"` im Root-File + ruft Compiler — kein zusätzliches Debounce nötig, weil Apply-Klick der Trigger ist
- [x] End-to-End-Verifikation: Typst-CLI kompiliert den generierten `style.typ` ohne Warnungen; svelte-check + electron-vite build clean (4 vor-existente Fehler ebenfalls mitbehoben)

**Phase B — Visual Style Editor (eigener Sidebar-Tab)** (Sessions 21–22, 2026-05-17 — Foundation abgeschlossen)

- [x] Sidebar-Tab "Design" angelegt (DesignPanel.svelte), `panelState.sidebarTab` Union erweitert
- [x] Color-Palette-Tool: 5 Slots mit @melloware/coloris-Picker, 8 kuratierte Presets, debouncedem `style:save`
- [x] Font-Browser: 7 OFL-Schriften gebündelt (Inter, IBM Plex Sans/Serif/Mono, JetBrains Mono, Crimson Pro, Spectral), Cards mit Live-Preview via `penwright-font://` Protokoll + @font-face, Buttons zum Mapping auf Body/Heading/Code
- [x] Bundling-Pipeline: `scripts/fetch-typst-fonts.mjs`, `scripts/audit-bundled-deps.mjs` erweitert um Font-OFL-Check, `--font-path` in `buildTypstCompileArgs()` und MCP-Server `typstCompileArgs()`, `TYPST_FONT_PATH` Env-Var via Setup-Wizard, `AcknowledgmentsDialog.svelte` zeigt Fonts neben Packages
- [x] Schema-Erweiterung: `custom.preamble` Escape-Hatch (CodeMirror-Editor im Design-Panel) + Round-Trip via `extractCustomBlock()`. Layout (Numbering / Header / Footer / Fill), Scale (paragraphSpacing / firstLineIndent), Headings.numbering ins style.json migriert. DesignPanel um Scale / Layout / Headings Sections erweitert
- [x] Konsolidierung: Document Settings auf `lang` + `bibliographyStyle` reduziert (Style-Tab raus), QuickSettings schreibt jetzt in style.json, Konflikt-Banner entfernt, Legacy "Style Templates"-Submenu aus dem Menü gezogen (MCP-Tools `penwright_list_styles` / `penwright_apply_style` bleiben als Legacy-Path bis das neue Theme-Format steht)

**Phase B Round 2 (Session 22 — komplett)**
- [x] Heading-Style-Designer mit H1–H6 + collapsible Cards mit Live-Preview-Lines
- [x] Special-Elements-Editor: Blockquote / Code-Block / Figure / Table. Callouts bewusst draußen — via `gentle-clues` + Custom-Code-Block lösbar
- [x] 6 Theme-Presets im neuen ProjectStyle-Format (Classic Academic, Modern Tech, Editorial Magazine, Minimal, Marketing Brochure, Thesis). Ersetzen die 7 alten Style-Templates
- [x] 6 Layout-Presets (A4 portrait/landscape, Magazine 2-col, Newsletter 3-col, A5 Booklet, A2 Poster) inkl. `layout.orientation` Schema-Erweiterung

**Phase C — Design-MCP-Tools** (Session 22 — komplett)

- [x] `penwright_get_style` / `penwright_update_style` (deep-merge mit Sanitizer)
- [x] `penwright_list_fonts` (gebündelte OFL-Fonts mit family / category / description)
- [x] `penwright_apply_palette` (presetId ODER per-slot hex overrides, kombinierbar)
- [x] `penwright_list_layouts` / `penwright_apply_layout` — Layout-Swaps via MCP
- [x] `penwright_apply_style` migriert auf THEME_PRESETS
- [x] `penwright_list_design_elements` / `penwright_insert_design_element` mit Library (Banner / Sidebar / Pull-Quote / Callout / Hero / Divider) — Anchor-basiert wie `add_image`
- [x] `penwright_generate_layout` (NL-Intent → Theme + Layout + optionaler Hero)
- [x] Design-Element-Library in `src/shared/designElements.ts`
- [x] MCP_SETUP_VERSION bumped 0.5.0 → 0.6.0

**Phase D — Design-Skill** (Session 22 — komplett)

- [x] `DESIGN_SKILL` in `skillTemplates.ts` — Color-Theory, Typografie-Pairing, Heading-Hierarchy, Layout-Patterns, "Modern Looks 2026", WCAG-Kontrast-Regeln, Anti-Patterns, Workflow-Rezept
- [x] In `ensureClaudeSkills` registriert (jetzt 5 Skills)
- [x] MCP-Prompt `design-conventions` eingebunden

### Phase 3.6: Magazine-Polish-Pack (Session 23, 2026-05-19 — **komplett**)

> Plan: [done/magazine-polish-plan.md](done/magazine-polish-plan.md). Audience zu ~100% AI (Claude Desktop via MCP) — die Bausteine sind so geschnitten, dass eine Sprach-KI ganze Magazin-Seiten daraus komponieren kann ohne dass der User hand-typesetten muss.

- [x] **9 neue Design-Elemente:** `drop-cap`, `divider-asterisks`, `divider-ornament`, `pull-quote-display`, `pull-quote-block`, `article-opener`, `section-opener`, `gallery-2up`, `gallery-3up`, `magazine-cover` (15 total, vorher 6)
- [x] **Round 5 Lifestyle-Quick-Wins (Session 23.1, 2026-05-20):** `gallery-asymmetric` (1 gross + 2 klein), `image-overlay` (Foto + Gradient + Headline), `stats-box` (By the numbers), `photo-caption-wrap` (kleines Foto + wrap-it Caption) → Library jetzt **19** Snippets, MCP-Binary 0.7.1
- [x] **Per-Chapter-Running-Heads (Session 23.2, 2026-05-20):** `{chapter}` und `{section}` Platzhalter in `pageHeader` / `pageFooter`-Markup-Strings; aufgeloest ueber Modul-level `chapter-name()` / `section-name()` Helper in style.typ. `magazine-editorial`-Preset benutzt jetzt `{chapter}` als Default. DESIGN_SKILL + Handbuch-Doku aktualisiert
- [x] **7. Layout-Preset `magazine-editorial`** — A4 portrait, 2 cols, 10.5pt, per-page Header-Strip mit Issue-Label + Accent-Rule
- [x] **Cross-Cutting Generator-Erweiterung:** `style.typ` exportiert `style-fonts` (body/heading/code) als Modul-level Dict; Design-Elemente referenzieren `style-fonts.heading` statt Font-Namen ins Template zu backen → Theme-Swap aktualisiert Typografie automatisch
- [x] **Photographer-Credit Schema:** `StyleFigure.creditSeparator` + `creditLabel` (default `" — "` + `"Photo: "`); Generator emittiert `figure-caption-credit(caption, credit)` Helper neben `style-colors` / `style-fonts`; DesignPanel Figure-Card um die zwei Inputs erweitert
- [x] **Magazine-Cover per-page-margin-override** via Typsts `#page(margin: 0pt)` für eine Seite — kleinster Schritt Richtung Full-Bleed ohne Schema-Arbeit
- [x] **Sample-Showcase erweitert:** `resources/sample-project/chapters/07-design-showcase.typ` zeigt 7 der 9 neuen Elemente live (Section-Opener + Magazine-Cover beschrieben, nicht inline weil sie Pagebreaks setzen)
- [x] **Skill-Updates:** `DESIGN_SKILL` Anti-Patterns um Drop-Cap-Häufigkeit + Opener-Doppelung + Section-Opener-Chaining ergänzt
- [x] **MCP-Binary-Rebuild:** `MCP_SETUP_VERSION` 0.6.0 → 0.7.0, Bun-Binary neu für aarch64 + x86_64 darwin

**Bewusst out of scope** (für eine spätere Iteration aufgehoben, falls Bedarf):
- [x] Full-Bleed-Images → **erledigt Session 26** (`full-bleed-image` + `spread-opener` Elemente, Round 6)
- [x] Marginalia / Side-Notes → **erledigt Session 26** (`margin-note` via drafting-Package, Round 6)
- [ ] Mosaik-Grids (3+ asymmetrische Bilder)
- [ ] Initialen-Heading-Differenzierung (erste Seite eines Kapitels vs. Folgeseiten)

### Phase 3.7: DOCX-Overhaul + Per-Chapter Section Styles (Sessions 25–26, 2026-06-04 — **komplett**)

> Volle Details im Session-Log von [project_status.md](project_status.md) (Sessions 25 + 26).

- [x] **DOCX-Overhaul (Session 25):** Serializer rendert Figures (Bild + „Abbildung N"), `#figure(table())` → echte Word-Tabelle, Display-Math + SVG → via Typst rasterisiert, `@fig/@tbl/@eq`-Cross-Refs aufgelöst, echte Word-Fussnoten, gentle-clues-Callouts → Box, Seitenzahl-Footer, numerischer/Autor-Jahr-Zitierstil. Roher Layout-/Design-Code wird übersprungen statt geleakt. Deserializer: Prosa mit `#emph/#strong/#raw/#footnote` (auch mehrzeilig) überlebt als echte Nodes (Editor + DOCX). Sample: 355 → 0 Code-Leaks, 0 → 3 eingebettete Bilder.
- [x] **Per-Chapter Section Styles / Phase E (Session 26):** `ProjectStyle.sections` + Generator (`emitCoreRules` + `#let <id>-style`), 5 Rubrik-Presets, 4 MCP-Tools (`list/define/apply/clear_section_style`), `section:*` IPC, UI (DesignPanel-Editor + Chapters-Dropdown). Scoped `#show: <id>-style` pro Kapitel; Theme/Layout-Apply erhält `sections`.
- [x] **Round-6 Magazin-Bausteine (Session 26):** `full-bleed-image`, `spread-opener`, `margin-note` (Library 19 → **22**); `magazine-cover` Full-Bleed-Bug gefixt. Dogfooding: 13-Seiten-Demo-Magazin „LANGSAM".
- [x] **MCP-Binary:** `MCP_SETUP_VERSION` 0.7.1 → **0.8.0**, Bun-Binary neu für beide Mac-Archs.

### Phase 4: Distribution

- [ ] Firebase-Projekt in Console anlegen (Region `europe-west3`)
- [ ] `firebase login` + `firebase init hosting` (public dir: `releases`)
- [ ] `firebase.json` + `.firebaserc` committen
- [ ] `.gitignore` ergaenzen (Binaries ignorieren, Manifest committen)
- [ ] `electron-updater` installieren + in `src/main/index.ts` einbinden
- [ ] `publish`-Config in `package.json` hinzufuegen
- [ ] Handbuch-Hosting auf Netlify eingerichtet (de/en)
- [x] „Open Sample Project"-Logik im StartScreen — Sample lebt unter `resources/sample-project/`, wird via `extraResources` mitgebundelt; `project:openSample` IPC kopiert nach `~/Documents/penwright-sample-thesis` (mit Suffix-Counter falls vorhanden), `git init` + initialer Version, oeffnet als Projekt
- [x] MCP-Binary-Build in den Package-Workflow eingebaut — `package:mac` ruft jetzt `build:mcp-binary:all` (beide Mac-Archs) vorab; `afterPack`-Hook re-signed die Binary mit JIT-Entitlements aus `build/entitlements.mac.mcp.plist`
- [ ] **macOS DMG bauen, signieren, notarisieren** — wichtigster offener Punkt. Identity (`Developer ID Application: Rene Jesser`) + Notarize-Plugin (`electron-builder-notarize`) sind in `package.json` verkabelt; bisher nie real durchlaufen. Bekannte Stolperkanten: Hardened-Runtime fuer das gebundlete `typst-*`-Binary, JIT-Entitlements fuer das Bun-compiled `penwright-mcp-<arch>` (via `afterPack-sign-mcp.mjs`), Notarize-Wartezeiten von Apple
- [ ] Auto-Discover-Wizard auf notarisiertem DMG E2E testen — `mcp:setup` muss aus `Contents/Resources/mcp/bin/` korrekt nach `~/Library/Application Support/Penwright/mcp-server/` kopieren und chmod+x setzen, Claude Desktop muss die kopierte signierte Binary spawnen koennen
- [ ] Artefakte deployen
- [ ] Download-Link auf penwright.online einbinden
- [ ] Auto-Updater End-to-End testen (alte Version installieren -> Update)

### Phase 5: QA & Release

#### Core-Features

- [ ] Alle Features auf macOS manuell testen
- [ ] Multi-File-Projekte, Includes, Zitationen
- [ ] File-Locking, externe Edits, Crash Recovery
- [ ] Undo AI Edit (externe Datei-Aenderung via MCP/Agent -> Undo)
- [ ] **Crash-Reporting E2E:** kuenstlichen Crash provozieren (`throw new Error('test')` in Renderer + Main), Boot-Dialog erscheint mit korrektem Inhalt, Mail-Vorbereitung oeffnet `feedback@penwright.online` mit Body
- [ ] **DOCX-Export auf realer 100-Seiten-Thesis** — in Word / Pages / LibreOffice oeffnen, TOC-Refresh, Heading-Numbering-Live-Test durch Umordnen
- [ ] Auto-Updater-E2E-Test
- [ ] Performance auf 100+ Seiten (Tippen, Scrollen im Preview, Recompile)
- [ ] Symlink-Angriffs-Test: Symlink `/project/x.typ -> /etc/passwd` setzen, sicherstellen dass Open/Write rejecten
- [ ] Lizenz-Tampering-Test: electron-store JSON editieren, Pro vortaeuschen, App sollte zurueck auf "Unlicensed" fallen
- [ ] DMG auf sauberem Mac (ohne Developer Tools) testen — Gatekeeper
- [ ] Git-Tag `v0.8.0` erstellen

#### Writer-Features (Sessions 11–15)

> Alles auf `/Users/renejesser/Desktop/test_thesis` durchziehen — das Projekt enthaelt Footnotes, Citations, Comments, Cross-References (Figuren / Tabellen / Equations / Section-Labels).

**Find in Project:**
- [ ] `Cmd+Shift+F` oeffnet das Slide-In-Panel
- [ ] Suche nach Wort liefert gruppierte Treffer pro Datei
- [ ] Optionen: case sensitive / whole word / regex / `.bib` einbeziehen verhalten sich jeweils richtig
- [ ] Klick auf einen Treffer scrollt im Editor zur Stelle
- [ ] Replace-All ueber alle Dateien funktioniert + Confirm-Dialog erscheint vorher

**Footnote-UI:**
- [ ] Toolbar-Button „Fn" inserts leere Fussnote, Popup oeffnet automatisch
- [ ] `/Footnote` slash-command verhaelt sich gleich
- [ ] Klick auf bestehende Fussnote oeffnet sie zum Editieren; `Esc` / `Cmd+Enter` schliesst
- [ ] Round-Trip: Fussnote schreiben, Datei reload — Inhalt bleibt erhalten

**Comments / Annotations:**
- [ ] Selektion + Toolbar „Cm" / Menue `Edit -> Add Comment` / `Cmd+Alt+M` legen Kommentar an
- [ ] **Highlights erscheinen sofort beim File-Open** (frueher: nur nach Klick auf Comments-Tab — Bug behoben)
- [ ] Klick auf Highlight scrollt im Side-Panel zum Eintrag
- [ ] Anchor-Klick im Side-Panel scrollt im Editor zur Stelle (mit Flash)
- [ ] Comments wandern als sichtbare `comments/<id>.md` ins Projekt
- [ ] Comments **erscheinen NICHT** im PDF/DOCX-Output
- [ ] Resolved-Toggle blendet Highlight aus, Eintrag bleibt im Panel
- [ ] Loeschen entfernt Datei + Highlight

**Backlinks:**
- [ ] Hover ueber ein Heading im Outline zeigt `↪`-Button → oeffnet Project-Search mit dem Heading-Text
- [ ] Right-Click auf Citation-Badge oeffnet Project-Search mit `@<citekey>` (whole-word)
- [ ] Beide Trigger zeigen alle Vorkommen ueber alle Kapitel

**Outline drag-to-reorder:**
- [ ] Heading-Row im Outline ist drag-bar
- [ ] Drop ueber/unter einer anderen Row bewegt den ganzen Block (Heading + zugehoerige Inhalte bis zum naechsten gleich-/hoeherrangigen Heading)
- [ ] Drop-Linie erscheint als blaue 2-px-Anzeige
- [ ] Drop-on-self / drop-direkt-darunter sind No-Ops
- [ ] Verschachtelte H2 unter H1 wandern mit
- [ ] Source-File reflektiert die Reihenfolge nach Save

**Inline Source Preview:**
- [ ] 350-ms-Hover ueber `@chen2021codex` oeffnet Karte mit Autor / Jahr / Titel
- [ ] „PDF oeffnen"-Button erscheint, wenn `sources/<citekey>*.pdf` existiert (test_thesis hat das fuer alle 5 Citations)
- [ ] Karte verschwindet **nicht** wenn Maus von Badge zu Karte wandert (250-ms-Grace)
- [ ] Klick auf „PDF oeffnen" oeffnet das PDF als Tab im PdfFileViewer

**Cross-References:**
- [ ] `/Reference` slash-command oeffnet den Picker
- [ ] `Edit -> Insert Reference…` Menue oeffnet ihn auch
- [ ] `Cmd+Alt+L` oeffnet ihn ebenfalls
- [ ] Picker zeigt alle Labels gruppiert nach Typ (Abbildung / Tabelle / Gleichung / Ueberschrift / Andere) mit Caption-Vorschau
- [ ] Filter-Input filtert ueber Label, Caption und Pfad
- [ ] Type-Tabs (Alle / Abb. / Tab. / Gl. / § / Andere) filtern korrekt
- [ ] Tastatur: `↑↓` navigiert, `Enter` fuegt ein, `Esc` schliesst
- [ ] Eingefuegte Pille (orange `↳ label`) ist visuell vom blauen `@`-Citation-Badge unterscheidbar
- [ ] Round-Trip: Reference einfuegen, save, reload — kommt als Reference-Node (nicht als Citation) zurueck
- [ ] Cross-File-Refs (Discussion -> @sec:results / @fig:scaling / @tbl:params / @eq:attention) resolven im PDF zu „Section 4 / Figure 1 / Table 1 / Equation (1)"
- [ ] Disambiguierungs-Edge-Case: ein Citekey wie `chen2021codex` (ohne Doppelpunkt, ohne bekanntes Praefix) bleibt Citation; ein Label wie `fig:scaling` wird Reference
- [ ] Picker zeigt korrekte Caption-Vorschau (test_thesis: „Parameter counts and architectural family…", „Parameter scaling of encoder vs. decoder…")

#### MCP-Server (Session 16)

> Smoke-Tests am laufenden MCP-Prozess via Claude Desktop oder Cowork. Pro-Lizenz noetig.

- [ ] **Versionen:** `penwright_save_version` mit Message → erscheint im ProjectPanel-Verlauf; `penwright_list_versions` liefert sie zurueck; `penwright_show_version` zeigt Diff; `penwright_restore_version` rollt zurueck (vorher Test-Version saven)
- [ ] **Comments:** `penwright_add_comment` mit anker-basiertem Insert → erscheint im CommentsPanel als gelbes Highlight; `penwright_list_comments` filtert; `penwright_resolve_comment` blendet aus; `penwright_delete_comment` entfernt die `.md`
- [ ] **Cross-Refs:** `penwright_list_labels` listet alle `<label>`s aus test_thesis; `penwright_insert_reference` mit existierendem Label klappt, mit nicht-existierendem schlaegt aehnliche Labels vor
- [ ] **Footnotes:** `penwright_add_footnote` mit `afterText` und Body → `#footnote[…]` an der Stelle; Klammer-Balance-Check rejected unbalanced Body
- [ ] **Search/Replace:** `penwright_search_project` mit `wholeWord: true` und Query `"@chen2021codex"` findet alle Backlinks; `penwright_replace_in_project` mit Citekey-Rename funktioniert (vorher save_version!)
- [ ] **Source-Lookup:** `penwright_find_source_for_citation({ citekey: "chen2021codex" })` liefert `sources/chen2021codex.pdf`
- [ ] **Export-Strict:** `penwright_export_pdf({ outputPath: "exports/test.pdf" })` erstellt `exports/`-Ordner falls fehlt; `outputPath: "/tmp/foo.pdf"` (ausserhalb Projekt) wird abgelehnt
- [ ] **DOCX:** `penwright_export_docx({ outputPath: "exports/test.docx" })` produziert ein in Word oeffenbares Dokument mit Multilevel-Numbering
- [ ] **Markdown-Import:** `penwright_import_markdown({ markdown: "# Test\n…", destPath: "chapters/06-test.typ" })` schreibt korrekt; `srcPath` mit absolutem Pfad ausserhalb des Projekts funktioniert (read-only)
- [ ] **Add-Image:** `penwright_add_image({ srcPath: "/path/to/chart.png", caption: "X", label: "fig:test", file: "chapters/01.typ", afterText: "..." })` kopiert Asset, baut Figure-Snippet, fuegt nach Anker ein, eine Round-Trip statt drei
- [ ] **Skill-Prompts:** `prompts/get` lieferte alle vier Skills (`typst-reference`, `penwright-conventions`, `research-workflow`, `writing-style`) aus den deployed `.claude/skills/<name>/SKILL.md`

#### Dokument-Zoom (Session 17)

- [ ] Editor-Zoom: Status-Bar-Prozent (`100 %`) klicken → Slider-Popover; Slider verschieben skaliert den Editor reaktiv
- [ ] `Cmd+Alt+=` / `Cmd+Alt+-` / `Cmd+Alt+0` funktionieren als Editor-Zoom-Shortcuts (View-Menue „Editor Zoom"-Submenu)
- [ ] PDF-Zoom: `−` / `+` im Preview-Header und in geoeffneten PDF-Tabs skalieren das PDF crisp (pdfjs-Viewport-Scale, kein verwaschenes Bitmap)
- [ ] `Cmd+Shift+=` / `Cmd+Shift+-` / `Cmd+Shift+0` als PDF-Zoom-Shortcuts (View-Menue „Preview Zoom"-Submenu)
- [ ] Scrollbars sichtbar auch bei Zoom > 100 % (horizontal + vertikal)
- [ ] Zoom-Levels werden in `<project>/.penwright/preferences.json` persistiert — Projekt schliessen + wieder oeffnen restored die Werte
- [ ] Browser-Zoom (`Cmd+=` etc.) bleibt erhalten unter „Zoom Window In/Out" — separat von Dokument-Zoom

#### MCP Auto-Discover-Wizard (Session 18)

- [ ] Erster Boot mit aktivierter Pro-Lizenz: Wizard erscheint ~2 s nach Start
- [ ] „Spaeter"-Button stasht die Version — Wizard kommt nicht beim naechsten Boot wieder
- [ ] „Mit Claude Desktop verbinden…" im Hilfe-Menue triggert den Wizard manuell
- [ ] Klick auf „Jetzt verbinden": Binary wird nach `~/Library/Application Support/Penwright/mcp-server/penwright-mcp` kopiert, `chmod 755`, in `claude_desktop_config.json` eingetragen
- [ ] Andere bestehende `mcpServers`-Eintraege bleiben unangetastet, Backup `.claude_desktop_config.Penwright-bak.<ts>.json` wird angelegt
- [ ] Ohne Pro-Lizenz: Wizard zeigt verstaendliche Fehlermeldung und schreibt keine Config
- [ ] Ohne Claude Desktop: Wizard erkennt das und bietet Download-Link, keine Config-Aenderung
- [ ] Idempotenz: Wizard zweimal aufrufen → kein Duplikat-Eintrag, `alreadyConfigured: true`
- [ ] **End-to-End** (auf notarisiertem DMG): nach Wizard-Run Claude Desktop neu starten, Penwright-Tools sind sichtbar, MCP-Server laeuft weiter wenn Penwright gequittet wird

### Phase 6: Post-Release / Nice-to-Have

- [ ] Linux AppImage + Windows Installer deployen (je nach Nachfrage)
- [ ] Dark Mode
- [x] Deutsche UI-Uebersetzung (volles i18n EN + DE, Session 28)
- [ ] „Publish to GitHub"-Button (aktuell nur via Terminal + `gh` CLI)
- [ ] Bundeled Offline-Handbuch (v1.1)
- [ ] Vollstaendiges WCAG 2.1 AA Accessibility-Audit
- [ ] Editor-interne Virtualisierung (TipTap rendert aktuell alle DOM-Nodes — Obergrenze liegt bei ~200 Seiten pro Einzel-Datei)
- [ ] Linux `.rpm`-Paket (fuer Fedora/RHEL)
- [ ] Offline-Cache fuer Zotero-Bibliographien
- [ ] Worker-basierter Serializer (nach inkrementellem Cache nicht mehr noetig, kann kommen falls 100 ms+ anfaellt)
- [ ] **MCP Phase 5:** Resources-API + Electron-IPC-Bridge zum laufenden App-Window — externe Agents koennen das laufende Editor-State live abfragen statt nur via Disk
