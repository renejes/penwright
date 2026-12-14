# Penwright Desktop — Handbuch

> **Version:** 0.21.8 (Pre-Release)
> **Letzte Aktualisierung:** 2026-12-08
> **English version:** [handbook.md](handbook.md)

---

## Was ist Penwright Desktop?

Penwright Desktop ist ein eigenstaendiger WYSIWYG-Editor zum **Schreiben und Gestalten** von [Typst](https://typst.app)-Dokumenten. Du arbeitest visuell — aehnlich wie in Google Docs oder Notion — und Typst setzt die Seite: Mathe, Layout, Magazine, Abschlussarbeiten, Broschueren. Der Compiler ist mitgeliefert.

Typisches Einsatzgebiet: wissenschaftliche Arbeiten, Buecher, Berichte, gestaltete Magazine. Dieselbe App fuer den Satz und fuer das Design.

Penwright ist eine von drei Apps, die **ineinandergreifen und jeweils auch allein funktionieren:**

| App | Wofuer |
|---|---|
| **[apROPos](https://github.com/renejes/apropos)** | Transparente KI-Research: Quellen, Provenienz, Synthese-Matrix, Sign-off. Synchronisiert `references.bib` (inkl. verlinkter PDFs ohne Kopie) und `apropos-dossier.md` direkt ins Penwright-Projekt — ganz ohne Zotero. |
| **[Easy Writing](https://github.com/renejes/easy-writing)** | Das Manuskript. Ein Ordner ist das Projekt; du schreibst Markdown/MDX mit `[@citekey]` und Fussnoten. Kein Layout-Studio. |
| **Penwright** (diese App) | Satz und Design. Oeffne ein Typst-Projekt oder einen Easy-Writing-Ordner und gestalte die Seite. |

Jede App geht allein. Zusammen: recherchieren → in Easy Writing schreiben → den Ordner hier oeffnen und setzen. Penwright **schreibt das Manuskript nicht um** (`[@key]` bleibt `[@key]`). Wortlaut gehoert zurueck nach Easy Writing.

**KI in der App.** Mit einem [Cursor](https://cursor.com)-Konto chattest du **in Penwright** (Ansicht → Chat). Der Agent bearbeitet das offene Projekt ueber dieselben MCP-Tools wie Cursor IDE und Claude Desktop. Penwright bleibt kostenlos; die Nutzung geht auf dein Cursor-Abo. Ohne Cursor-Konto funktionieren Editor, Vorschau und Export weiter.

---

## Erste Schritte

### Voraussetzungen

- **macOS**, **Windows** oder **Linux**
- **Typst CLI** — **nicht mehr noetig**. Die App bringt die passende Typst-Binary selbst mit, du brauchst nichts zusaetzlich zu installieren.

### App installieren

Ab v0.7.0:
- **macOS:** DMG von [penwright.online](https://penwright.online) herunterladen und in den Ordner "Programme" ziehen
- **Windows:** NSIS-Installer herunterladen und ausfuehren
- **Linux:** AppImage herunterladen, ausfuehrbar machen (`chmod +x`), starten

### Erstes Projekt oeffnen

Penwright arbeitet projekt-basiert: ein Projekt ist ein Ordner mit mindestens einer `.typ`-Datei. Die App startet immer am Start Screen — du entscheidest, was geoeffnet wird.

- **File -> New Project…** (`Cmd+N`) — Neues Projekt aus Template
- **File -> Open Project…** (`Cmd+O`) — Ordner waehlen
- **„Open Sample Project"** auf dem Start Screen — kopiert eine kommentierte Mini-Thesis ueber AI-gestuetztes wissenschaftliches Arbeiten an einen Speicherort deiner Wahl (Default: `~/Documents/penwright-sample-thesis`). Inkl. fuenf realer Open-Access-Quellen (PDFs in `sources/`), drei Beispiel-Comments und einer initialen Version im Verlauf. Jedes Feature mindestens einmal demonstriert
- **Recent Projects** auf dem Start Screen — letzte Projekte mit einem Klick wieder oeffnen

Um ein Projekt zu schliessen ohne die App zu beenden: **File -> Close Project** (`Cmd+Shift+W`) — du kommst zum Start Screen zurueck und kannst ein anderes Projekt oeffnen.

---

## App-Layout

```
+--------------------------------------------------------------+
|                        (Titelleiste)                          |
+------------------------------+-------------------------------+
|[Files Outline Chapters       | ＋ B I U S  H1 H2 H3  bul Link|  Top-Bar:
| Project Comments]            |                              |  Nav-Tabs + Toolbar
+------+-------------------------------+-----------------------+
|      |  [main.typ] [refs.bib]        |                       |
| Side-|  WYSIWYG-Editor               |   Preview Panel       |
| bar  |  ------------------------------|   (Live-PDF, volle   |
|      |  Chat (optional, Editorbreite)|    Hoehe)             |
+------+-------------------------------+-----------------------+
| [Project][Preview]  Kapitel-Look ▾  1.247 Wörter · …  DE |
+--------------------------------------------------------------+
```
Die **Navigations-Tabs** (Files / Outline / Chapters / Project / Comments) sitzen in der Top-Bar; Klick zeigt das Panel, Klick auf den aktiven Tab klappt die Seitenleiste ein. Der **＋-Button** links in der Toolbar öffnet das Einfügen-Menü (siehe [Inhalte einfügen](#inhalte-einfügen--button--und-)). Die **Mitte der Statusleiste** ist die kontextuelle **Look**-Steuerung (Kapitel-Look / Global-Look / Look — siehe [das Look-Modell](#design--das-look-modell)). Es gibt keinen separaten „Design"-Tab — Gestalten lebt in `style.typ` und der Statusleiste. Der **Chat** sitzt unter dem Editor (so breit wie die Seite); die PDF-Vorschau bleibt vollhoehe. Siehe [Chat in der App](#chat-in-der-app).

**Oberflächensprache (Englisch / Deutsch):** Penwright übernimmt beim ersten Start die OS-Sprache. Wechseln kannst du jederzeit über den kleinen **DE/EN-Schalter** rechts in der Statusleiste oder unter **Dokument → Dokument-Einstellungen… → Oberfläche**. (Das ist die *App*-Sprache — getrennt von der Textsprache eines Dokuments, die `#set text(lang: …)` setzt.)

### Panels ein-/ausblenden

| Panel | Shortcut | Status Bar Button |
|-------|----------|-------------------|
| Sidebar (links) | `Cmd+Alt+B` | **Project** |
| Preview (rechts) | `Cmd+Shift+P` | **Preview** |
| Chat (unter dem Editor) | `Cmd+J` | — (oder **Ansicht → Chat umschalten**) |

Alle Panels sind per Drag resizeable.

---

## Der Editor

### Toolbar

| Button | Funktion | Shortcut |
|--------|----------|----------|
| **＋ Einfügen** | Öffnet ein Menü mit allem Einfügbaren — Überschriften, Listen, Bilder, Tabellen, Formeln, Fußnoten, Zitate, Querverweise, Seitenumbrüche, Typst-Blöcke. **Dieselbe Liste wie `/`** im Text; `@` springt direkt zu Zitaten & Verweisen. | — |
| **B** | Fett | `Cmd+B` |
| *I* | Kursiv | `Cmd+I` |
| S | Durchgestrichen | `Cmd+Shift+X` |
| `</>` | Inline-Code | `Cmd+E` |
| Link | Link einfuegen/bearbeiten | `Cmd+K` |
| H1 / H2 / H3 | Ueberschriften | `Cmd+Alt+1/2/3` |
| bul | Aufzaehlung | `Cmd+Shift+8` |
| num | Nummerierte Liste | `Cmd+Shift+7` |
| { } | Code-Block | `Cmd+Alt+C` |
| Fn | Fußnote einfuegen (oeffnet Popup-Editor) | — |
| Cm | Kommentar zur Auswahl (oder Wort am Cursor) | `Cmd+Alt+M` |

### Native Menueleiste

Alle projekt- und dokument-bezogenen Aktionen liegen in der **nativen Menueleiste** (oben am Bildschirm auf macOS, oben am Fenster auf Windows / Linux). Fuenf Top-Level-Menues:

- **File** — New Project (`Cmd+N`), Open Project (`Cmd+O`), Close Project (`Cmd+Shift+W`), **Save Project as Preset…**, Save (`Cmd+S`), Save As (`Cmd+Shift+S`), Export PDF / DOCX, **Export to Web (HTML)**, Import Markdown, Link Zotero Library, Open Sources Folder, Add Citation Manually
- **Edit** — Undo / Redo / Cut / Copy / Paste / Select All, Find & Replace (`Cmd+F`), **Find in Project…** (`Cmd+Shift+F`), **Add Comment** (`Cmd+Alt+M`), **Insert Reference…** (`Cmd+Alt+L`), Undo AI Edit
- **View** — Toggle Sidebar (`Cmd+Alt+B`), Toggle Preview (`Cmd+Shift+P`), **Chat umschalten** (`Cmd+J`), plus Standard-Window-/Zoom-Rollen
- **Document** — Document Settings (**Oberflächensprache** + Dokumentsprache + Zitierstil; der Look des Dokuments lebt in `style.typ`), Merge Document, Split into Chapters, Open as Typst Source, Ensure Bibliography
- **Help** — Show Introduction, User Guide, Keyboard Shortcuts (`Cmd+/`), Report Issue, **MCP Connection…**, **Connect to Claude Desktop…**, **Open Crash Reports** (oeffnet `<userData>/crash-reports/` im Finder); About auf Windows / Linux

In-Text-Inserts (Bild, Tabelle, Mathe, Zitat, Trenner, Seitenumbruch etc.) gehen drei Wege: der **＋ Einfügen**-Button links in der Toolbar, **Slash-Commands** (tippe `/` im Editor — siehe unten) oder `@` für Zitate & Verweise.

### Inhalte einfügen — ＋-Button, `/` und `@`

Der Toolbar-**＋**-Button und das Slash-Menü speisen sich aus **derselben Liste** — nimm, was dir lieber ist: der Button ist der sichtbare Einstieg, `/` der schnelle Weg, wenn du die Namen kennst. Tippe `@` direkt für Zitate und Querverweise.

| Befehl | Beschreibung |
|--------|--------------|
| `/Überschrift 1-3` | Ueberschriften |
| `/Aufzählung` | Ungeordnete Liste |
| `/Nummerierte Liste` | Geordnete Liste |
| `/Zitat` | Blockzitat |
| `/Codeblock` | Generischer Code-Block (für Code-Beispiele im Text) |
| `/Trennlinie` | Horizontale Linie |
| `/Seitenumbruch` | Neue Seite beginnen |
| `/Inhaltsverzeichnis` | Fügt `#outline()` als Live-Inhaltsverzeichnis-Karte ein |
| `/Formel` | Typst-Formelblock |
| `/Typst-Code` | Roher Typst-Block — für `#set` / `#show` / Farben etc. Verlassen mit **✓ Fertig**, `Esc` oder `Cmd+Enter` |
| `/Bild` | Bild einfuegen |
| `/Fußnote` | Fussnote — Popup oeffnet sich automatisch zur Eingabe |
| `/Zitation` | `@` als Trigger fuer den Citation-Picker |
| `/Querverweis` | Cross-Reference-Picker — waehle ein `<label>` zum Einfuegen als `@label` |
| `/Tabelle` | Tabelle einfuegen (mit Header) |
| `/Artikel-Auftakt` | Kicker, Titel, Vorspann & Byline |
| `/Initial` | Erster Absatz mit Initialbuchstaben |
| `/Pull-Quote` | Großes zentriertes Zitat mit Quelle |
| `/Interview-Frage` | Fette Frage für ein Interview |
| `/Notizkasten` | Gerahmte Notiz mit Titel |
| `/Bildtafel` | Foto mit gerahmter Anmerkung |
| `/Spalten` | Mehrspaltiger Abschnitt |
| `/Zwischenstück` | Stiller zentrierter Trenner |
| `/Randnotiz` | Stille Notiz im Außenrand |

### „Aus diesem Projekt" — die eigenen Bausteine deines Projekts

Unter den Standard-Einträgen hat das ＋-Menü einen Abschnitt **Aus diesem Projekt**. Er listet die Bausteine, die *dieses* Projekt für sich selbst definiert: eine Bildtafel, ein Pull-Quote, ein Infokasten, eine Preiszeile — was auch immer in den projekteigenen Dateien (`style.typ`, `macros.typ`, …) steht, von dir geschrieben oder von der KI, die das Design gebaut hat. Ein Klick fügt den fertigen Aufruf mit Platzhalterwerten ein, die du überschreibst — ein Textfeld trägt den Namen des Parameters, ein Bildfeld `assets/bild.jpg`, der Rumpf das Wort `Inhalt`. Optionale Werte bleiben ganz weg und behalten so die Vorgabe, die der Baustein selbst definiert. Das `/`-Menü bietet dieselben Bausteine an; es ist eine flache Liste, tippe also den Namen des Bausteins.

Dafür muss nichts registriert werden. Penwright liest die Definitionen des Projekts und bietet sie an, wie sie sind. Im Menü steht immer der Name des Bausteins; eine Kommentarzeile direkt über der Definition wird zur Beschreibung darunter, sonst siehst du die Signatur. (Auf der Karte weiter unten ist der Kommentar dann die Überschrift.)

**Warum ein Baustein in manchen Dateien auftaucht und in anderen nicht:** Ein Baustein funktioniert nur in einer Datei, die ihn importiert hat. Typst reicht einen Import aus dem Hauptdokument *nicht* an ein Kapitel weiter — ein Kapitel, das die Datei mit der Definition nicht selbst importiert, kann den Baustein nicht benutzen, und das Dokument würde nicht mehr kompilieren. Deshalb wird die Liste pro Datei gebaut: Sie zeigt genau das, was an deiner Cursorposition benutzbar ist, und ändert sich beim Dateiwechsel. Fehlt ein Baustein, den du erwartest, importiert die Datei ihn nicht (das Hauptdokument tut es meist).

Definiert ein Projekt nichts Eigenes, fehlt der Abschnitt einfach.

### Die Baustein-Karte

Ein Baustein in deinem Text — selbst eingefügt oder von der KI ins Dokument geschrieben — ist keine Code-Wand, die du nur anschauen kannst. Ist ein Block genau ein Aufruf eines Bausteins, den diese Datei sieht, zeigt Penwright ihn als **Karte**: oben der Name des Bausteins, darunter eine Zeile pro Wert, links die Bezeichnung, rechts der aktuelle Wert. Ein weggelassener Wert steht als *(Vorgabe)* da. Ein Baustein ohne Werte sagt das ausdrücklich.

- **Klick auf die Karte** öffnet ein kleines Formular mit einem Feld pro Wert. Was du tippst, geht direkt ins Dokument.
- **Ein Feld, das eine Datei will, bekommt einen „Datei wählen…"-Knopf**, statt dich einen Pfad tippen zu lassen — du wählst das Bild, Penwright kopiert es nach `assets/` und schreibt den richtigen relativen Pfad.
- **Ein Feld leer lassen** heißt „nimm den Vorgabewert aus der Definition": der Wert wird aus dem Aufruf entfernt und nicht als leerer Text geschrieben.
- **`</> Code`** oben rechts auf der Karte zeigt den rohen Typst-Quelltext genau dieses Blocks, **Formular** führt zurück. In beide Richtungen geht nichts verloren.

Eine Änderung ersetzt genau den einen Wert, den du geändert hast. Alles andere im Block bleibt unangetastet — deine Zeilenumbrüche, deine Kommentare und jeder Wert, den du nicht angefasst hast.

**Manche Blöcke bleiben absichtlich Code.** Ist ein Block nicht ein ganzer Aufruf, den Penwright sicher lesen kann — zwei Aufrufe in einem Block, eine offene Klammer, etwas, das sich nicht unverändert zurückschreiben lässt — behält er das schlichte Textfeld. Das ist Absicht: Ein Formular über einem Block, den der Editor nur halb versteht, würde irgendwann an der falschen Stelle hineinschreiben.

### Satz-Ansicht & Manuskript-Modus

Auf dem Mac startet der Editor in der **Satz-Ansicht** (umschaltbar per Klick auf **Satz-Ansicht / Manuskript** in der Statusleiste neben dem Zoom):

- **Papierblatt-Satzspiegel:** Der Text liegt auf einem zentrierten Blatt über dem Schreibtisch-Hintergrund; Breite und Seitenränder richten sich nach dem eingestellten Papierformat (`a4`, `a5`, Querformat, …) und `margin`. Beim Zoomen skaliert das ganze Blatt proportional mit.
- **Live-Design-Spiegel:** Schriften (inkl. der 7 gebündelten OFL-Familien in allen Schnitten), Überschriften-Hierarchie (`h1`–`h6`), Zeilenabstand, Absatzabstand, Erstzeileneinzug, Blocksatz, Papier-/Textfarben, Blockzitate, Codeblöcke und Tabellen folgen live deiner `style.json` (und bei handgeschriebenen Projekten per automatischer Erkennung deiner `style.typ`) — inklusive aktivem **Kapitel-Look**.
- **Echte Seitenzahl-Marker:** Nach jeder Typst-Kompilierung liest Penwright die tatsächlichen Seitenzahlen aus dem PDF und zeigt neben passenden Überschriften im linken Blattrand dezent `S. 1`, `S. 4`, … an (ohne künstliche Seitenumbrüche vorzutäuschen).
- **Manuskript-Modus:** Ein Klick schaltet auf die durchgehend weiße Schreibfläche mit klarer Standard-Typografie zurück (auf dem iPad immer aktiv).

### Rohblöcke — wann bleibt etwas Code?

Penwright versucht, so viel wie möglich ruhig direkt im Fließtext oder als native Karte darzustellen, und greift nur noch dann zum **Typst-Rohblock**, wenn ein Konstrukt nicht verlustfrei editierbar abgebildet werden kann:

- **Direkt im Fließtext (kein Rohblock mehr):** Zitate (`@key`, `@key[S. 12]` sowie `#cite(<key>, form: "prose" | "year" | "author")`), Querverweise (`@fig:…`, `@tbl:…`), Inline-Kommentare (`// …`, `/* … */`), Definitions-/Termlisten (`/ Begriff: Beschreibung`), hochgestellte Fußnoten (`¹`) sowie `#text(font: …, size: …, fill: …)[…]`.
- **Als eigene WYSIWYG-Karten/Blöcke:** `#outline(...)` als klickbare **Live-Inhaltsverzeichnis-Karte** (mit `⚙` für Titel/Tiefe), `#bibliography(...)` als Literaturvorschau, `#table(...)` **und** `#figure(table(...), caption: [...]) <label>` als bearbeitbare Tabelle, einzelne `#v(…)` als schmaler Abstand sowie projekteigene `#let`-Makroaufrufe als **Baustein-Karte**.
- **Bewusst als ruhiger Rohblock erhalten:** Formeln (`$ … $`), globale Layout-/Konfigurationsregeln (`#set`, `#show`, `#import`, `#include`, `#let`), Kommentar-Blöcke, komplexe Tabellen (z. B. `table.cell(colspan: …)` oder Ausdrucks-Captions) sowie Blöcke mit mehreren gemischten Aufrufen. Jeder Rohblock trägt eine sprechende Bezeichnung (z. B. *Formel*, *Kapitel eingebunden*, *Seiteneinrichtung*) und wird 1:1 unverändert zurückgeschrieben.

### Tabellen (inkl. `#figure(table(...))`)

Eine `#table(...)` **oder** eine beschriftete `#figure(table(...), caption: [...]) <tbl:…>` öffnet sich als **echte Tabelle, in die du zellenweise tippen kannst**. Klick in eine Zelle und bearbeite sie wie jeden anderen Text.

- **Tabellenunterschrift & Label:** Ist die Tabelle in `#figure(...)` gekapselt, erscheint darunter direkt die zentrierte Tabellenunterschrift (`Tabelle 1: …`) samt optionalem Label-Badge (`tbl:…`). Ein Klick darauf — oder der Punkt **Tabellenunterschrift…** im Zahnradmenü (`⚙`) — öffnet das Bearbeitungs-Popup, mit dem du auch jede normale Tabelle nachträglich beschriften und per `@tbl:…` referenzierbar machen kannst.
- **Zahnrad & ✓ Fertig:** Die kleine Leiste unter der Tabelle bietet Zeilen/Spalten hinzufügen & entfernen, Tabellenunterschrift bearbeiten, Tabelle löschen sowie **✓ Fertig**, um den Cursor darunter im Fließtext fortzusetzen.
- **Gestaltung bleibt unberührt:** Spaltenbreiten, Ausrichtung, Füllfarben, Linien, Innenabstände und zusätzliche `#figure`-Parameter (`placement:`, …) bleiben **genau so, wie sie geschrieben wurden**. Nur die Spaltenzahl passt Penwright an, wenn du tatsächlich Spalten hinzufügst oder löschst.

**Manche Tabellen bleiben absichtlich ein Rohblock.** Nutzt eine Tabelle Konstrukte, die nicht verlustfrei abbildbar sind — etwa per Ausdruck berechnete Spaltenbreiten, `table.cell(colspan: …)`, eine Ausdrucks-Caption oder Wrapper-Kommentare außerhalb von `table(...)` —, bleibt der gesamte Block Typst-Quelltext.

### Inhaltsverzeichnis (`#outline`)

Ein `#outline(...)` (auch über `/Inhaltsverzeichnis` oder **＋**) erscheint als **ruhige Inhaltsverzeichnis-Karte** mit dem konfigurierten Titel (`title: [...]`) und einer Live-Vorschau der Überschriften im offenen Dokument (Klick springt direkt zur Überschrift). In einer Hauptdatei, die nur Kapitel per `#include` einbindet, zeigt die Karte den Hinweis, dass das Verzeichnis beim Satz automatisch aus allen Kapiteln entsteht. Über das `⚙`-Symbol rechts oben bearbeitest du den Typst-Aufruf (`title:`, `depth:`, `target:`, …), ohne ihn neu schreiben zu müssen.

### Multi-Tab Editor

- Mehrere Dateien gleichzeitig als Tabs offen
- Tab-Leiste ueber dem Editor mit Dateinamen
- x Button zum Schliessen einzelner Tabs
- **Rechtsklick** auf Dateien in der Sidebar -> "Open in New Tab"
- **Rechtsklick** auf `.typ`-Dateien -> "Open as Text" (oeffnet im Code-Editor statt WYSIWYG)
- `.typ` oeffnet im WYSIWYG-Editor
- `.bib`, `.txt`, `.md`, `.yaml` etc. oeffnen im Code-Editor (CodeMirror 6)
- `.pdf` oeffnet im eingebauten PDF-Viewer (Text markierbar + kopierbar)

### Bilder

**Einfuegen:**
- **Slash-Command:** `/Bild` -> Datei-Auswahl
- **Drag & Drop:** Bild vom Finder oder aus der Sidebar (assets/) in den Editor ziehen

**Bild-Dialog (Klick aufs Bild):**
- **Breite:** Presets (25 %, 50 %, 75 %, 100 %) oder Custom (z. B. `60%`, `8cm`)
- **Alt-Text:** Bildbeschreibung
- **Ausrichtung:** Links, Zentriert, Rechts

**Guard:** Bilder, die in einen Code-Block (Preamble, #show etc.) gedroppt werden, werden automatisch nach dem Block eingefuegt — kein Compile-Fehler.

Bilder werden automatisch in `assets/` kopiert und als `#image("assets/...")` eingefuegt. Bilder, die bereits im Projekt liegen, werden nicht dupliziert.

### Zitate im Fließtext & Autocomplete

Tippe `@` im Editor -> Dropdown mit allen Quellen aus den `.bib`-Dateien:
- Filterbar nach Citekey, Autor, Titel, Jahr — optional direkt mit Seitenzahl (`@key[S. 12]`)
- **Ruhige Darstellung im Text:** Gelöste Zitate werden direkt wie im fertigen Text aus der `.bib` angezeigt — z. B. `(Müller, 2024, S. 12)`, `Müller (2024)` bei `form: "prose"`, `2024` bei `form: "year"` oder `Müller` bei `form: "author"`. Nur eine feine gepunktete Linie deutet das aktive Zitat an; Klick öffnet das Popup für Seitenzahl und Form (`prose`/`year`/`author`), Rechtsklick sucht alle Fundstellen im Projekt.
- Unbekannte Keys erscheinen als `@citekey`, damit fehlende `.bib`-Einträge sofort auffallen.
- Funktioniert mit **apROPos** (`references.bib`) und Zotero-verknüpften `.bib`-Dateien (`zotero.bib`).

### Inline Source Preview

Hover ueber ein `@citekey`-Badge fuer ~ 350 ms und ein kleines Popover erscheint mit:
- Autor, Titel und Jahr aus dem `.bib`-Eintrag
- **PDF oeffnen**-Button, sobald im `.bib`-Eintrag (`references.bib` oder `zotero.bib`) ein `file`-Pfad hinterlegt ist (z. B. aus **apROPos** oder Zotero, ohne Kopie!) oder eine passende PDF in `sources/` liegt

Konvention: Quell-PDFs in den `sources/`-Ordner legen und so benennen, dass der **Dateiname mit dem Citekey beginnt** — `chen2021codex.pdf`, `chen2021codex_supplement.pdf`, `chen2021codex-arxiv.pdf` matchen alle. Klick auf **PDF oeffnen** und die Quelle erscheint als regulaerer Tab im integrierten PDF-Viewer (Text markierbar + kopierbar).

Die Karte bleibt 250 ms nach Verlassen des Badges sichtbar — du kannst die Maus also auf die Karte fuehren, ohne dass sie verschwindet.

---

## Neues Projekt erstellen

**OEffnen:** File -> New Project… (`Cmd+N`) — oder die grosse „Neues Projekt"-Karte auf dem Start-Screen.

### Die Preset-Gallery

Der Dialog ist eine **Gallery, nach Projekttyp gruppiert**, mit gerenderten Vorschau-Thumbnails. Pro Typ gibt es oben eine **„Leer"-Karte** (nur das Grundgeruest) und darunter fertige **Presets** — echte, compile-getestete Projekte mit fertigem Design **und** Platzhalter-Text (Lorem), den du einfach ueberschreibst.

Projekttypen: Dokument · Abschlussarbeit · Paper · Brief · Buch · **Magazin** · Report/Whitepaper · Newsletter/Zine · Portfolio/Case-Study · Kochbuch. Jeder Typ hat mehrere Design-Varianten — von sehr modern ueber Dark-Mode, Pastell, Pop, Retro bis knallbunt (Kinderbuch, Poster).

**Magazin-Presets sind das Highlight:** **jedes Kapitel hat ein anderes Layout** (Cover, Editorial mit Initiale, Feature mit Bildtafel, zweispaltiges Interview, Essay, dreispaltige Rubrik …) — du schreibst einfach ins Kapitel und bekommst das Layout geschenkt.

**Vorschau:** Ueber eine Preset-Karte hovern -> **„Vorschau"** -> ein Overlay blaettert dir die ersten Seiten des Designs durch (Pfeile / ←→ / Punkte), mit „Diese Vorlage verwenden".

**Erstellen:** Karte waehlen -> „Projekt erstellen" -> Speicherort waehlen -> das Preset wird kopiert und oeffnet sich auf einem schreibbaren Kapitel.

### Eigene Presets speichern

**File -> „Save Project as Preset…"** (bei geoeffnetem Projekt) speichert dein aktuelles Projekt als wiederverwendbares Preset in deine persoenliche Bibliothek (`userData/presets/`), inkl. gerendertem Thumbnail. Es erscheint dann in der Gallery unter seinem Typ mit einem **„Meins"-Badge** (und einem Loeschen-Button beim Hover). So baust du dir deine eigene Vorlagen-Sammlung.

### Design aus einem Preset importieren

Im **Look-Designer** (Doppelklick auf `style.typ`) -> Abschnitt **„Aus Preset importieren"**: uebernimm aus einem beliebigen Preset das **ganze Design**, nur die **Farben**, nur die **Schriften**, nur das **Layout** oder die **Kapitel-Rubriken** — direkt in dein offenes Projekt. Laeuft ueber die safe-apply-Engine (kompiliert-oder-Rollback, rueckgaengig-machbar).

### Was jedes neue Projekt automatisch bekommt

- Die Projektdateien (main.typ, chapters/, ggf. style.typ / macros.typ / assets)
- `assets/` fuer Bilder, `sources/` fuer Quellen-PDFs
- `.claude/skills/` mit Claude-Code-Skills (typst, Penwright, research, writing-style, design)
- `versions/` — eine benannte Kopie pro Kapitel, ab der ersten Version, die du speicherst
- `.gitignore` — haelt `.penwright/` aus einem Git-Repo heraus, das du selbst fuehrst
- `.penwright/` fuer Auto-Backups + AI-Edit-Snapshots (versteckt, projekt-lokal)
- Einen Initial-Commit

> Ein **KI-Agent** kann per MCP dasselbe: `penwright_list_presets` + `penwright_create_from_preset` legen ein Projekt aus einem Preset an (siehe „MCP Server").

---

## Sidebar

Die Sidebar hat fuenf Tabs:

### Files
- Rekursiver Dateibaum, Back-Button, **Neuer Ordner** (Inline-Eingabefeld — Enter speichert, Esc bricht ab), **Asset hinzufuegen** (Datei-Auswahl, kopiert nach `assets/`)
- Leere Ordner wie `assets/` und `sources/` bleiben sichtbar, damit du immer weisst, wo Sachen hingehoeren
- `.claude/` Ordner sichtbar fuer Skills; `.git/` und `.penwright/` sind ausgeblendet
- Bilder aus `assets/` sind per Drag & Drop in den Editor ziehbar
- Rechtsklick -> "Open in New Tab"

### Outline
- Live Heading-Hierarchie (H1 -> H2 -> H3), Klick navigiert zum Heading
- **Per Drag umsortieren:** zieh eine Heading-Zeile nach oben oder unten — die ganze Sektion (Heading + alles bis zum naechsten gleich- oder hoeherrangigen Heading) wandert mit. Eine blaue 2-px-Linie zeigt das Drop-Ziel. Funktioniert nur innerhalb einer Datei; kapitelweises Umsortieren laeuft weiterhin ueber den **Chapters**-Tab.
- **Backlinks finden:** Hovern ueber ein Heading laesst rechts einen kleinen Pfeil **↪** erscheinen — Klick darauf zeigt jede Stelle im Projekt, wo das Heading erwaehnt wird (siehe [Backlinks](#backlinks--wo-wird-das-sonst-noch-erwaehnt))

### Chapters (Include-Manager)
- `#include` Statements, Pfeile zum Umsortieren (sofortiges UI-Update), x zum Entfernen, + Add Chapter
- Der **Look** des Kapitels wird nicht mehr hier gesetzt — er lebt in der **Statusleiste**, während du das Kapitel bearbeitest (Kapitel-Look ▾ + der **✎**-Editor). Siehe [das Look-Modell](#design--das-look-modell).

### Project
Dieser Tab bündelt **Kapitelversionen**, **Auto-Backups** und **KI-Rückgängig** an einem Ort über den Umschalter (**Fassungen | Auto & KI**). Siehe **[Versionen & Auto-Backup](#versionen--auto-backup)**. Kurzfassung:
- **Fassungen** — legt eine benannte Kopie der `.typ`-Datei im aktiven Tab unter `versions/` ab; jede Fassung hat ein **⋮**-Menü (Lesen, Bearbeiten, Zur Hauptfassung, Umbenennen, Löschen)
- **Auto & KI** — KI-Änderungen im ganzen Projekt mit einem Klick zurückholen und Auto-Backups wiederherstellen (vor dem Wiederherstellen wird dein aktueller Stand automatisch als Sicherheits-Backup gesichert)

### Comments
- Liste aller Kommentare zur **aktuellen Datei** oder **dem ganzen Projekt** (Tab oben im Panel)
- Pro Eintrag: Anker-Vorschau (kursiv, klickbar — springt im Editor zur Stelle), Body-Textarea (Auto-Save nach kurzer Tippe-Pause), „erledigt"-Haken, Loeschen
- Erledigte Kommentare sind ausgeblendet — Checkbox „Erledigte zeigen" macht sie wieder sichtbar
- Vollstaendiger Workflow: siehe Abschnitt **[Kommentare & Notizen](#kommentare--notizen)** weiter unten

> **Hinweis:** Es gibt keinen „Design"-Sidebar-Tab mehr. Gestalten lebt jetzt **dort, wo es wirkt** — `style.typ` öffnen für den Look des ganzen Dokuments, die Statusleisten-Steuerung für den Look eines Kapitels, **Ansicht → Chat** (oder Rechtsklick → „In Chat einfügen") für eine einzelne Stelle. Siehe [das Look-Modell](#design--das-look-modell).

---

## Suche im Projekt

Fuer **Suche und Ersetzen ueber alle Kapitel hinweg** gibt es eine separate Suche, getrennt von der einzeldatei-Suche (`Cmd+F`).

**Oeffnen:** `Cmd+Shift+F` oder Menue **Edit -> Find in Project…**

**Funktionen:**
- Live-Suche, debounced ~ 200 ms
- Vier Optionen, alle als Toggle-Buttons:
  - **Aa** — Gross-/Kleinschreibung beachten
  - **W** — Nur ganze Woerter
  - **.*** — Regulaerer Ausdruck
  - **.bib** — `.bib`-Dateien einschliessen (sonst nur `.typ`)
- Treffer gruppiert nach Datei, jede Datei mit Treffer-Anzahl, auf-/zuklappbar
- **Klick auf einen Treffer** oeffnet die Datei und scrollt im Editor zur Stelle, das Match wird kurz hervorgehoben
- **Ersetzen** (Pfeil-Toggle links neben der Suche): zweites Eingabefeld erscheint, „Alle ersetzen"-Knopf bittet vorher um Bestaetigung („X Treffer in Y Datei(en) ersetzen?")
- Maximal 1000 Treffer total — bei mehr wird die Liste mit Hinweis abgeschnitten

**Tipps:**
- Vor einem grossen Replace empfiehlt sich, zuerst ueber das Project-Panel **eine Version zu speichern** — dann kannst du jederzeit zurueck.
- In der laufenden Datei greift weiterhin `Cmd+F` mit der gewohnten Suche (visuelles Highlight im aktuellen Tab).

---

## Fussnoten

Typst rendert Fussnoten nativ — gross-Buchstabe als hochgestellte Zahl im Fliesstext, Fussnotenkoerper unten auf derselben Seite.

**Einfuegen:**
- **Toolbar:** Klick auf **Fn** in der Editor-Toolbar
- **Slash-Command:** `/Fußnote`

In beiden Faellen wird eine leere Fussnote an der Cursor-Position eingefuegt und der **Inline-Popup-Editor oeffnet sich automatisch** zum Eingeben.

**Bearbeiten:** Klick auf eine bestehende Fussnote im Editor oeffnet den Popup mit dem Body zum Editieren. Der Body wird **live** gespeichert (jeder Tastendruck), Esc oder `Cmd+Enter` schliesst den Popup.

**In der Source:** `#footnote[Dein Text]` — wird vom Typst-Compiler nummeriert und positioniert.

**Im Editor:** eine dezente, hochgestellte Ziffer (`¹`, `²`, …) direkt im Fließtext — ohne den Satz optisch zu unterbrechen. Beim Überfahren zeigt der Tooltip den Fußnotentext direkt an; ein Klick öffnet das Bearbeitungs-Popup. Echte Seitenplatzierung und Endnummerierung erscheinen in der PDF-Vorschau rechts.

---

## Cross-References

In Typst kannst du Figuren, Tabellen, Gleichungen oder Headings mit einem `<label>` markieren und von ueberall im Projekt mit `@label` darauf verweisen. Typst nummeriert beim Compilen automatisch — wenn du Kapitel umstellst oder eine Figur einfuegst, aktualisieren sich alle Verweise ohne Zutun.

Penwright gibt dir einen Picker, der jedes `<label>` im Projekt auflistet, damit du dir keine Namen merken musst.

### Label setzen

Schreib das Label direkt nach dem Element, auf das du verweisen willst:

```typst
#figure(
  image("plot.png"),
  caption: [Parameter-Skalierung],
) <fig:scaling>

= Method <sec:method>

$ "Attention"(Q, K, V) = "softmax"(frac(Q K^T, sqrt(d_k))) V $ <eq:attention>
```

Konventionell bekommen Labels ein Praefix nach Art des Verweises — `fig:`, `tbl:`, `eq:`, `sec:`, `chap:` etc. Der Picker gruppiert seine Treffer ueber diese Praefixe, und der Editor unterscheidet damit Reference von Citation (siehe unten).

> **Equation-Refs** brauchen aktivierte Nummerierung. Setze in deiner `main.typ` Preamble `#set math.equation(numbering: "(1)")` — sonst weist Typst jeden `@eq:…`-Verweis beim Compile zurueck.

### Reference einfuegen

Drei Wege, den Picker zu oeffnen:

- **Slash-Command:** `/Querverweis`
- **Menue:** `Edit -> Insert Reference…`
- **Shortcut:** `Cmd+Alt+L`

Der Picker zeigt jedes Label im Projekt, gruppiert nach Typ (Abbildungen / Tabellen / Gleichungen / Ueberschriften / Andere) mit Caption-Vorschau und Quellort (`chapters/04-results.typ:24`). Das Suchfeld filtert ueber Label, Caption und Pfad. ↑↓ navigiert, Enter fuegt ein, Esc bricht ab.

Im Editor erscheint die eingefuegte Node als **orangene `↳ label`-Pille** — visuell klar unterschieden vom blauen `@citekey`-Citation-Badge. In der Source serialisiert sie zur normalen Typst-Syntax `@label`.

### Citation vs. Reference — Disambiguierung

Typst nutzt fuer Citations (`@chen2021codex`) und Cross-References (`@fig:scaling`) dieselbe `@…`-Syntax. Penwright unterscheidet sie ueber den Namen:

- Enthaelt einen Doppelpunkt (`:`) — Reference
- Beginnt mit einem bekannten Praefix (`fig`, `tbl`, `eq`, `sec`, `chap`, `app`, `thm`, `lem`, `def`, `cor`, `prop`, `algo`, `lst` und ihre Vollformen) — Reference
- Sonst — Citation

Deshalb ist das `@`-Autocomplete reserviert fuer Citations (Citekeys sind konventionell schlichte Slugs). Fuer Refs nutzt du den Picker.

---

## Kommentare & Notizen

Kommentare sind **gelbe Anmerkungen am Text** im Penwright-Editor. Sie werden **nicht** ins PDF kompiliert; **offene Kommentare** werden beim DOCX-Export automatisch als native **Word-Randkommentare** mitgegeben, damit Betreuer-Feedback sauber zwischen Penwright und Word wandert.

**Speicherung:** Jeder Kommentar ist eine **eigene Markdown-Datei** im sichtbaren Ordner `comments/` im Projekt-Wurzelverzeichnis. Frontmatter (YAML) speichert Anker-Text, Datei, Autor, Datum, Status. Body ist freier Markdown — Listen, Links, Code-Snippets, alles erlaubt.

```
mein-projekt/
├── main.typ
├── chapters/
├── comments/                              ← sichtbar
│   ├── 2026-04-28-1432-a3f.md
│   └── 2026-04-29-0901-b1e.md
└── ...
```

Vorteil: Cloud-Sync (Dropbox / iCloud) nimmt Kommentare automatisch mit, dein Betreuer kann sie in jedem beliebigen Editor oeffnen, sie sind Git-diffbar, du kannst sie auch von ausserhalb der App bearbeiten.

**Erstellen:**
1. Text im Editor markieren (oder Cursor in ein Wort setzen)
2. **Toolbar-Button „Cm"** klicken oder Menue **Edit -> Add Comment** (`Cmd+Alt+M`)
3. Sidebar wechselt automatisch in den **Comments-Tab**, der neue Eintrag ist fokussiert, du kannst direkt lostippen
4. Tippen wird mit ~ 400 ms Verzoegerung in die `.md` geschrieben

**Visuell:** Der kommentierte Text bekommt einen **gelb-orangenen Hintergrund** mit unterer Linie. Klick auf das Highlight scrollt im Comments-Panel zum passenden Eintrag.

**Filter im Panel:**
- **Aktuelle Datei** vs **Ganzes Projekt** (Tabs oben im Panel)
- **Erledigte zeigen** (Checkbox) — erledigte Kommentare sind sonst ausgeblendet

**Aktionen pro Kommentar:**
- **Anker-Klick** (kursiver Text in Anfuehrungszeichen) springt im Editor zur Stelle, das Highlight blinkt kurz
- **✓ Erledigt** versteckt den Kommentar aus der Liste (umkehrbar mit ↺)
- **× Loeschen** entfernt die `.md`-Datei nach Bestaetigung

**Reanchoring:** Wenn du Text vor einem kommentierten Abschnitt einfuegst, verschiebt sich der Anker. Penwright findet ihn beim Datei-OEffnen ueber den gespeicherten Anker-Text wieder. Wenn der Anker-Text geloescht oder so stark geaendert wurde, dass er nicht mehr findbar ist, wird der Kommentar **orphaned** markiert (rotes Warndreieck) — du kannst ihn dann manuell neu zuordnen oder loeschen.

**Bekannte MVP-Limitierungen:**
- Anker-Text muss innerhalb eines Absatzes / einer Ueberschrift liegen — Kommentare, die ueber Absatz-Grenzen hinweg ankern, werden als orphaned markiert.
- Mehrere Kommentare mit **identischem** Anker-Text in derselben Datei zeigen alle dasselbe (erste) Highlight.

---

## Backlinks — „Wo wird das sonst noch erwaehnt?"

Bei wissenschaftlichem Schreiben ist der Konsistenz-Check wichtig: jede Erwaehnung eines Konzepts oder einer Quelle ueber alle Kapitel hinweg finden. Penwright hat dafuer zwei eingebaute Trigger, die im Hintergrund [Suche im Projekt](#suche-im-projekt) mit der richtigen Query starten.

**Heading-Backlinks:**
- Im **Outline**-Sidebar-Tab: hovern ueber ein Heading laesst rechts einen kleinen Pfeil **↪** erscheinen
- Klick darauf oeffnet die Project-Search mit dem **Heading-Titel** als Query
- Zeigt jede Stelle im Projekt, wo dieser Begriff (oder ein Cross-Reference auf das Heading) auftaucht

**Citation-Backlinks:**
- **Right-Click** (Cmd+Klick auf macOS) auf eine Citation-Badge im Editor (`@chen2021codex` etc.)
- Oeffnet die Project-Search mit `@<citekey>` als Whole-Word-Query
- Listet alle Kapitel auf, in denen die Quelle zitiert wird

In beiden Faellen ist die Suche eine ganz normale [Find-in-Project](#suche-im-projekt) — du kannst die Optionen (Aa / W / .* / .bib) nachjustieren oder gleich „Alle ersetzen" durchziehen, falls du z. B. einen Citekey umbenennen willst.

---

## Live-Preview

- **Root-Datei Kompilierung:** Bei Chapters wird automatisch main.typ kompiliert (die Vorschau zeigt immer das *ganze* Dokument, nicht ein einzelnes Kapitel)
- **PDF-Rendering** ueber pdf.js — viewport-virtualisiert, also bleibt die Vorschau auch bei 100+ Seiten fluessig
- **Text markieren & kopieren** in der Vorschau dank pdf.js' TextLayer
- **Fehleranzeige:** Typst-Fehler werden im Preview Panel ausgegeben
- **Aktualisierungs-Modus (auto / manuell):** standardmäßig aktualisiert sich die Vorschau live beim Tippen (400 ms Debounce). Für lange Dokumente kannst du unter **Dokument → Dokument-Einstellungen… → Vorschau** auf **manuell** umstellen — dann wird weiterhin automatisch gespeichert, die Vorschau kompiliert aber nur, wenn du den **↻ Aktualisieren**-Button in der Vorschau-Leiste klickst. Ein „Veraltet"-Hinweis + ein hervorgehobenes ↻ zeigen, wenn die Vorschau hinterherhinkt.
- **Folgt dem aktiven Kapitel:** wechselst du zu einer Kapiteldatei, scrollt die Vorschau zur ersten Seite dieses Kapitels (über die PDF-Lesezeichen gematcht). Der Sprung passiert nur beim *Wechsel*, nie beim Tippen.
- **Einzelseite oder Doppelseite:** ein kleiner `▭▭`-Schalter in der Vorschau-Leiste wechselt zwischen Einzelseiten-Scrollen und einer **2-up-Doppelseiten-Ansicht** — Seite 1 allein, dann 2–3, 4–5 … nebeneinander, so wie ein Magazin aufgeschlagen wird. Praktisch für Doppelseiten und Full-Bleed-Layouts. Pro Projekt gespeichert (zusammen mit den Zoom-Stufen).

---

## Zoom (Editor + Vorschau)

Editor- und PDF-Vorschau lassen sich unabhaengig voneinander zoomen, 50 % bis 200 % in 10er-Schritten:

- **Editor-Zoom:** unten rechts in der Status-Leiste steht das aktuelle `100 %` als Button. Klick darauf oeffnet einen kleinen Slider mit `−` / `+` und Reset. Per Tastatur: `Cmd+Alt+=` (rein), `Cmd+Alt+-` (raus), `Cmd+Alt+0` (zurueck auf 100 %).
- **PDF-Vorschau-Zoom:** oben im Preview-Panel ist eine schmale Leiste mit `− 100 % +`. Klick auf das Prozent setzt zurueck. Per Tastatur: `Cmd+Shift+=` (rein), `Cmd+Shift+-` (raus), `Cmd+Shift+0` (zurueck). Der PDF-Zoom gilt sowohl fuer die Live-Vorschau rechts als auch fuer geoeffnete Source-PDFs (z. B. via Citation-Hover „PDF oeffnen").
- **Scrollbars** sind immer sichtbar — bei Zoom > 100 % wird die Seite breiter als das Panel und du kannst horizontal scrollen.
- **Pro Projekt gespeichert:** Beim naechsten Oeffnen desselben Projekts sind deine Zoom-Levels wieder da. Die Werte liegen in `<projekt>/.penwright/preferences.json` und reisen mit, wenn du den Ordner kopierst.
- **Browser-Zoom** (`Cmd+=` / `Cmd+-` / `Cmd+0`) zoomt das ganze Fenster und bleibt im View-Menue unter „Zoom Window In/Out" verfuegbar — selten noetig, aber unveraendert.

---

## Import & Export

### Easy-Writing-MDX-Projekt
- **Datei → Projekt öffnen…** und den Ordner wählen, den Easy Writing exportiert hat (keine einzelne Flatten-Datei).
- Penwright erkennt `project.yaml`, lädt `chapters` in genau dieser Reihenfolge (bzw. `index.mdx` beim Blog) und setzt aus dem `.mdx`.
- Das Manuskript bleibt 1:1: `[@citekey]` / `[@citekey, p. 12]` werden nicht zu `(Autor, Jahr)` aufgelöst, Pandoc-Fußnoten `[^id]` behalten ihren Wortlaut, `<Figure … />` behält Caption und Alt, die `.bib` bleibt unangetastet.
- Layout und Typografie gehören ins Design-Panel / die KI-Design-Tools (`style.typ`). Sie dürfen das `.mdx` nicht umschreiben.
- **Datei → Markdown importieren…** ist der ältere Einzeldatei-Pfad (schreibt ein neues `.typ`). Nicht auf eine Easy-Writing-Ordnerkopie anwenden.

### Markdown Import
- **File -> Import Markdown…**
- Konvertiert: Headings, Bold/Italic, Links, Images, Listen, Code Blocks, Blockquotes, Pandoc-Zitate, Fußnoten, GFM-Tabellen, `<Figure />`
- YAML-Frontmatter wird uebersprungen
- Erzeugt eine neue `.typ`-Datei (ohne festes Look-Preamble — es gilt das `style.typ` des Projekts)

### apROPos & Zotero Integration
- **apROPos (ohne Zotero):** Verknuepfst du dein Penwright-Projekt in **apROPos**, aktualisiert apROPos bei jedem Sign-off automatisch `references.bib` (inkl. verlinkter PDFs im `file`-Feld, ohne Kopie in `sources/`) sowie `apropos-dossier.md` (Synthese-Matrix, `@citekey[S. X]`, Zitate). Penwrights File-Watcher laedt die Citekeys live nach; Hover → **PDF oeffnen** und `penwright_search_sources` greifen direkt auf die zentralen apROPos-PDFs zu.
- **Zotero (optional):** **File -> Link Zotero Library…** waehlt eine Zotero Better BibTeX `.bib`-Datei, kopiert sie als `zotero.bib` ins Projekt und haelt sie per Auto-Sync aktuell, solange die App laeuft. Alle Quellen erscheinen im `@`-Autocomplete.

### Export-Dialog

Bei Multi-Chapter-Projekten oeffnen **File -> Export PDF** oder **Export DOCX** einen Dialog, in dem du:
- Mit einem Klick zwischen **PDF**, **DOCX** und **Web (HTML)** wechseln kannst. Bei Web kommen zwei weitere Optionen dazu: ob das Heft eine lange Seite wird oder eine Seite pro Kapitel, und ob Bilder ins HTML eingebettet oder danebengelegt werden
- **Die zu exportierenden Kapitel** per Checkbox auswaehlst — jedes Kapitel zeigt seine erste H1 als Titel
- Das **Literaturverzeichnis** ein-/ausschalten kannst
- Per **alle / keine**-Shortcuts schnell die Auswahl steuern kannst

Titelseite, Abstract und alles ausserhalb von `#include` werden immer mit-exportiert. **PDF oeffnet diesen Dialog immer**, auch bei einem Ein-Datei-Dokument, weil die Druckoptionen hier liegen. Nur ein DOCX-Export aus einer einzelnen Datei geht direkt zum Save-Dialog.

### PDF Export

Nutzt die gebundelte Typst-CLI fuer das (ggf. gefilterte) Projekt. Das PDF entspricht 1:1 der Vorschau.

### Für den Druck (Print-Export)

Beim PDF-Export zeigt der Dialog jetzt eine Option **„Für den Druck"**, die aus dem Bildschirm-PDF eine **druckerei-taugliche** Datei macht — komplett in Typst, ohne externes Tool:

- **Beschnitt (Bleed)** (3 mm / 5 mm / frei): die physische Seite wird auf allen Seiten über das Endformat hinaus vergrößert, damit randabfallende Bilder nach dem Schneiden keinen weißen Blitzer hinterlassen.
- **Schnittmarken:** Eckwinkel im Beschnitt — *diese Marken sind die Trim-Definition* (siehe Hinweis unten).
- **Doppelseiten + Bundzuwachs:** Innen-/Außenstege je nach Seitenparität, mit Extra-Platz am Bund. Anders als der Beschnitt werden Doppelseiten **auch beim Schreiben** angezeigt, weil ein gebundenes Heft sich tatsächlich anders liest.
- **dpi-Preflight:** ein nicht-blockierender Hinweis listet Bilder, die wahrscheinlich zu niedrig aufgelöst für den Druck sind (unter ~1500 px an der kurzen Kante).
- **„Als Standard merken":** speichert die Druckeinstellungen im Projekt-Design, sodass der Dialog beim nächsten Mal vorbelegt ist.

Schnellster Weg: **Datei → Als PDF exportieren… → „Für den Druck" anhaken**. Um ein Projekt einmalig als Druckprojekt einzurichten, im Look-Designer das Layout-Preset **„Magazin (Druck) · A4 + 5 mm Beschnitt"** anwenden — dann ist der Dialog vorbelegt und Doppelseiten erscheinen schon beim Schreiben.

Ein **Doppelseiten-Bild** („Double-Truck" — ein Foto über zwei gegenüberliegende Seiten und über den Bund) gibt es als Design-Element; im Druck-Export blutet es automatisch an die physischen Ränder. Zum Beurteilen die **Doppelseiten-Vorschau** nutzen (siehe Live-Preview).

> **RGB, nicht CMYK.** Penwright liefert ein druckfertiges **RGB**-PDF mit Beschnitt + Schnittmarken. Typst kann weder ein ICC-Profil einbetten noch PDF/X-Boxen (Trim/Bleed) setzen, daher **sind die gezeichneten Schnittmarken die Trim-Definition** — die CMYK-/PDF-X-Umwandlung ist ein Nachschritt (die Druckerei mit ihrem kalibrierten Profil, oder Acrobat / Ghostscript). Für farbverbindlichen Offsetdruck die Druckerei konvertieren lassen.

### DOCX Export

Das DOCX wird mit echten Word-Styles erzeugt und deckt jetzt die reichen akademischen Konstrukte ab, nicht nur Fliesstext:
- **Multi-Chapter-faehig:** alle `#include`-Kapitel werden in den Output gemerged (das alte „nur die offene Datei"-Verhalten ist weg)
- Ueberschriften, Bibliographie, Code-Bloecke und Zitate nutzen benannte Word-Styles — im Style-Panel einheitlich anpassbar
- Seitengroesse, Raender, Schriftart, Schriftgroesse, Zeilenabstand werden aus deinen Typst `#set`-/Design-Settings uebernommen (z. B. A4 + Libertinus 11 pt); **Kopf- und Fusszeilen** aus `style.layout.pageHeader` / `pageFooter` werden als echte Word-Header/Footer exportiert (inkl. lebendiger `STYLEREF`-Felder fuer `{chapter}`/`{section}`, Rechts-Tabstopp fuer `#h(1fr)` und Seitenzahlen)
- **Heading-Nummerierung live:** hat deine Typst-Datei `#set heading(numbering: "1.1")`, bekommen die Ueberschriften Word-Multilevel-Numbering. Wenn dein Betreuer Kapitel in Word umstellt, aktualisieren sich die Zahlen automatisch.
- **Abbildungen & Tabellen:** Abbildungen werden zu eingebetteten Bildern plus „Abbildung N"-Caption; `#figure(table(…))` und `#table(…)` werden zu echten Word-Tabellen mit proportionalen Spaltenbreiten (`columns: (1fr, 3fr)`, `%`, `cm`), Farben/Padding aus `style.json` und „Tabelle N"-Caption
- **Formeln** (`$ … $` Display-Math) werden ueber das gebundelte Typst zu scharfen Bildern gerendert und behalten ihre Gleichungsnummer; **SVG-Abbildungen** werden genauso rasterisiert
- **Klickbare Querverweise:** `@sec:…` / `@fig:…` / `@tbl:…` / `@eq:…` werden zu anklickbaren internen Word-Hyperlinks („Abschnitt 1.2" / „Abbildung 1" / „Tabelle 2" / „(3)"), die direkt zur jeweiligen Textmarke springen
- **Native Word-Randkommentare:** offene Projekt-Kommentare aus `comments/` werden als echte Word-Kommentare am jeweiligen Ankertext eingebettet (erledigte Kommentare bleiben draussen)
- **Fussnoten** werden zu echten Word-Fussnoten (inkl. ihrer Inline-Auszeichnung); verschachtelte und aufeinanderfolgende nummerierte Listen behalten die korrekte Nummerierung
- Citations werden als `(Autor Jahr)` gerendert, oder als `[n]`, wenn der Bibliographie-Stil numerisch ist (IEEE, Vancouver, …); `#info` / `#tip` / `#warning` / …-Callouts werden zu einer schattierten Akzent-Box
- TOC- und Bibliographie-Ueberschriften werden passend zur Dokumentsprache lokalisiert (DE/EN/FR/ES/IT/PT/NL)
- **Was bewusst weggelassen wird:** reiner Seiten-Design-Code — Full-Bleed-Layouts, Magazin-Opener, mehrspaltige Spreads, Drop-Caps und anderes rein Visuelles — hat kein Word-Aequivalent und wird *uebersprungen* statt als Monospace-Quelltext gedumpt. Fuer design-getriebenen Output ist PDF das Liefer-Format; **DOCX ist das Manuskript-Format** (Fliesstext, Struktur, Abbildungen, Math, Tabellen, Fussnoten, Referenzen).

### Web-Export (HTML) — das Editorial Web Pack

**Print *und* Web aus einer Quelle.** Exportiere dein Dokument — oder ein ganzes Magazin — als self-contained, responsives HTML fürs Web. Dasselbe Manuskript, aus dem dein Druck-PDF wird, wird eine echte Webseite, ohne zweites Editieren.

**So geht's:** **Datei → Ins Web exportieren (HTML)… (HTML)…**, dann einen Ordner wählen — Penwright schreibt ein kleines Bundle dorthin.

**Zwei Formen, automatisch aus dem Dokument erkannt:**
- Ein **normales Dokument** (Thesis, Bericht, Paper) → **eine self-contained Seite** (`index.html`), plus `fragment.html` (nur der Artikel, zum Einbetten), eine neutrale `meta.json` und ein `assets/`-Ordner für Bilder.
- Ein **Magazin** (eine Titelseite oder zwei bzw. mehr Artikel-Auftakte) → eine **Mini-Website**: ein Heft-**Index** (Cover + anklickbares Inhaltsverzeichnis) und **eine Seite pro Artikel**, jede mit „‹ zurück zum Inhalt" und Vor/Zurück-Navigation. Jeder Artikel bekommt eine eigene Datei — ein einzelner Artikel ist für sich teilbar.

**Was mitkommt** — alles Bedeutungstragende, nicht nur Fließtext:
- Überschriften, Listen, Zitate, Code
- **Abbildungen** und **Tabellen** mit automatischer „Abbildung N"- / „Tabelle N"-Caption
- **Mathe** — Display-Formeln werden vom gebündelten Typst zu scharfem, skalierbarem Inline-**SVG** gerendert (kein unscharfes Raster, keine externe Mathe-Bibliothek)
- **Querverweise** — `@fig:x` wird zu „Figure 1", `@sec:y` zu „Section 2.1", auf das Ziel auf der Seite verlinkt
- **Zitate** — gruppiert und formatiert wie im PDF (`(Bender et al., 2021; …)`, oder `[1, 2]` bei numerischen Stilen), in die Bibliographie verlinkt
- **Fußnoten** — nummeriert, am Artikelende in einer Endnoten-Sektion gesammelt, mit „↩"-Rücksprung
- **Bibliographie** — eine APA-nahe „References"-Sektion, jeder Eintrag verankert, sodass Zitate direkt darauf verlinken
- das **Magazin-Design** — Drop-Caps, Pull-Quotes, Callouts, mehrspaltige Abschnitte, Randnotizen, Artikel-Auftakte und das Cover — als echtes, responsives Web-Design; Farben und Schriften kommen aus denselben Design-Tokens wie das PDF, und Blocksatz wird übernommen

**Es ist eine Neu-Interpretation, kein Screenshot des PDFs.** Das Web ist eine umfließende Spalte, deshalb wird die Print-Geometrie *übersetzt*, nicht kopiert: ein Full-Bleed-Aufmacher oder ein Doppelseiten-Bild wird ein Vollbreiten-Web-Hero; Randnotizen sitzen auf breiten Screens in einer Außenspalte und klappen auf dem Handy inline; mehrspaltige Abschnitte fallen auf Mobil auf eine Spalte zusammen.

**Bewusst framework-agnostisch** — der Output macht keine Annahmen darüber, wohin er kommt:
- der Artikel trägt sein eigenes **scoped CSS**, präfixiert, sodass es nie mit den Styles einer Host-Seite kollidiert
- `fragment.html` ist nur der `<article>` — einbettbar in Astro, WordPress, Ghost, einen Static-Site-Generator oder dein eigenes CMS
- `index.html` ist eine eigenständige Seite, als reine Datei hostbar
- `meta.json` sind neutrale Metadaten (Titel, Sprache und — beim Magazin — die Artikelliste)
- Bilder werden mit relativen Links nach `assets/` kopiert

---

## Design — das „Look"-Modell

Penwright entkoppelt Schreiben und Gestalten. Du gestaltest **dort, wo es wirkt** — drei Flächen, ein Wort („Look"):

- **Ganzes Dokument → `style.typ` öffnen.** Doppelklick auf `style.typ` im Datei-Baum (oder die **✦ Look**-Steuerung in der Mitte der Statusleiste) öffnet den **visuellen Look-Designer** — nicht den rohen generierten Code. Themes, Palette, Fonts, Scale, Layout, Headings, Elemente, Custom-Code. Jedes Projekt hat eine `style.typ`.
- **Ein Kapitel → die Statusleiste.** Während du ein Kapitel bearbeitest, zeigt die Statusleiste in der Mitte **Kapitel-Look ▾** — wähle eine Magazin-Rubrik (Feature / Interview / Essay / …). Das **✎** öffnet einen vollen Editor für diesen Look (Akzent- + Primärfarbe, Body/Heading-Font, Basisgröße, Zeilenabstand, Spalten, H1–H3) mit **„Für alle mit diesem Look"** vs. **„Nur dieses Kapitel"** (forkt eine kapitel-eigene Variante). Seitenformat, Ränder und Kopfzeilen bleiben immer dokumentweit.
- **Eine Stelle → Chat.** Text markieren, Rechtsklick **In Chat einfügen**, dann beschreiben, was dort passieren soll. Oder einfach in den Chat schreiben, ohne etwas zu markieren — der Agent wählt die Werkzeuge. Der Chat nutzt dein Cursor-Konto (Einstellungen → Cursor).

**Sicher per Design:** Jede Design-Änderung — deine in der App und die der KI über MCP — wird *vor* dem Übernehmen kompiliert. Würde sie nicht kompilieren, wird sie zurückgerollt und dein letzter funktionierender Look bleibt; das Dokument bleibt nie kaputt. Der Look-Designer hat ein **↩ Rückgängig**.

Jede Änderung schreibt nach `<project>/.penwright/style.json` und regeneriert `<project>/style.typ` — die Root-Datei zieht die Regeln per `#import "style.typ": *` plus `#show: apply-style` rein.

### Bereiche im Look-Designer (`style.typ` öffnen)

| Section | Steuert |
|---------|---------|
| **Farbpalette** | Fuenf semantische Slots (primary / accent / text / background / muted) — jeder mit Coloris-Picker plus Hex-Textfeld |
| **Paletten-Presets** | Acht kuratierte 5-Farben-Paletten (Modern Tech, Editorial, Earth Tones, High Contrast, Minimal Mono, Forest Deep, Sunset Warm, Ocean Classic). Apply tauscht nur Farben |
| **Themes** | Sechs vollstaendige ProjectStyle-Snapshots (Classic Academic, Modern Tech, Editorial Magazine, Minimal, Marketing Brochure, Thesis). Apply ueberschreibt alles ausser dem Custom-Code-Block |
| **Layout-Presets** | Acht Geometrie-Wechsel (A4 Portrait, A4 Landscape, Magazine 2-Spalten, Newsletter 3-Spalten, A5 Booklet, Magazine Editorial mit Header-Strip, A2 Poster, Magazin (Druck) · A4 + 5 mm Beschnitt) — Paper, Orientation, Margin, Columns, optional Base-Size |
| **Fonts** | Drei Font-Slots (body / heading / code) plus Font-Browser. Jede Karte rendert die Familie + Beispielsatz live in den sieben gebuendelten OFL-Fonts |
| **Scale** | Base-Size, Leading, Paragraph-Spacing, First-Line-Indent |
| **Layout** | Paper, Orientation, Margin, Columns, Page-Numbering, Header-Markup, Footer-Markup, Page-Fill (Background-Color-Expression). Header/Footer akzeptieren die Platzhalter `{chapter}` (aktueller H1-Titel) und `{section}` (aktueller H2-Titel) — z.B. `{chapter} · ISSUE 1` ergibt eine pro-Kapitel mitwandernde Running-Head. |
| **Headings** | H1–H6 als collapsible Cards — Size, Weight, Color-Slot, Top-Margin pro Level; plus ein einziges Numbering-Pattern |
| **Bausteine** | Die 24 fertigen Layout-Bausteine (siehe unten) — Liste filtern, Felder ausfuellen, **An Cursorposition einfuegen**. Warnt, wenn die offene Datei `style.typ` nicht importiert, weil ein Baustein dort die Projektfarben nicht faende |
| **Elements** | Blockquote, Code-Block, Figure (inkl. Photographer-Credit-Separator + Label fuer `figure-caption-credit(caption, credit)` Helper), Table — jede als collapsible Card mit strukturierten Feldern (Border-Slot / Padding / Italic-Toggle / Caption-Position / Zebra-Rows / etc.) |
| **Section Styles** | Per-Chapter "Rubriken" fuer Magazin-Layouts — benannte Overlays (Accent / Fonts / Spalten / Heading-Treatment), die du im **Chapters**-Tab einem einzelnen Kapitel zuweist. Fuenf Built-in-Presets (Feature / Interview / Essay / Photo-Essay / Department); collapsible Liste mit Accent-Swatch, Spaltenzahl und Loeschen. Page-Geometrie + Running-Heads bleiben dokument-level |
| **Custom Typst-Code** | Escape-Hatch: freier Typst-Code im CodeMirror-Editor. Wird ans Ende von `style.typ` in einen fenced Block angehaengt, der jede Regeneration ueberlebt |

### Themes vs. Palette-Presets vs. Layout-Presets

- **Palette-Preset** — nur die fuenf Farb-Slots aendern sich. Nimm das wenn Typografie und Layout passen, aber die Farben nicht.
- **Theme** — Farben + Fonts + Scale + Layout + Headings + Elements aendern sich alle in einem Klick. Dein Custom-Code-Block bleibt erhalten.
- **Layout-Preset** — nur Paper / Orientation / Margin / Columns / Base-Size aendern sich. Stapelbar auf ein Theme um Typografie zu behalten und Geometrie zu swappen (z.B. *Editorial Magazine* Theme + *Magazine 2-Spalten* Layout).

### Power-User-Escape-Hatch

Die Custom-Typst-Code-Section unten im Design-Panel akzeptiert beliebigen Typst — `#import` von gebuendelten Paketen, custom `#show heading.where(level: 1): it => { … }` Regeln mit Linien-Dekoration, Helper `#let` Bindings etc. Der Block ist fenced (Marker-Kommentare am Anfang und Ende), sodass der Auto-Generator ihn nie ueberschreibt. Bei jedem Save eines Themes, einer Palette oder eines Feldes wird der Custom-Block woertlich zurueckgelesen und am Ende der regenerierten `style.typ` neu emittiert.

### Design-Elemente (Library)

Eine **24 Elemente** umfassende Library parametrischer Snippets — Banner, Sidebar, Pull-Quote (drei Varianten: regular / Display / Block), Callout, Hero, Section-Divider (drei Varianten: regular / Asterisks / Ornament), Drop-Cap, Article-Opener, Section-Opener, Image-Gallery 2-up / 3-up / asymmetric (1 gross + 2 klein), Image-Overlay (Foto mit Gradient + Headline drueber), Stats-Box ("By the numbers"-Sidebar), Photo-Caption-Wrap (kleines Foto mit Caption drumherum via wrap-it), Magazine-Cover, Full-Bleed-Image (randlose Ganzseite), Spread-Opener (full-bleed Opener mit Headline ueber Gradient), Margin-Note (Marginalia im Aussenrand via drafting), Spread-Image (ein Foto ueber zwei gegenueberliegende Seiten, im Druck-Export bis an die physischen Raender).

Du erreichst sie **auf zwei Wegen**: ueber den Abschnitt **Bausteine** im Look-Designer (`style.typ` oeffnen) — filtern, Felder ausfuellen, „An Cursorposition einfuegen" — oder aus Claude Desktop ueber die MCP-Tools `penwright_list_design_elements` / `penwright_insert_design_element`. Jede Referenz auf `style-colors.*` / `style-fonts.*` bedeutet, dass sich das Element automatisch re-themed, wenn du Palette oder Fonts wechselst. Der `magazine-cover` setzt `#page(margin: 0pt)` fuer die Coverseite — der Rest des Dokuments behaelt seine konfigurierten Raender. `style.typ` exportiert dafuer sechs Modul-level Werte: `style-colors`, `style-fonts`, `style-bleed` (0 mm am Bildschirm, im Druckexport der Beschnitt — das Element „Doppelseiten-Bild" braucht es, ein handgeschriebenes `style.typ` ohne diesen Wert kann es also nicht tragen), `figure-caption-credit(caption, credit)` fuer Foto-Quellen-Captions sowie `chapter-name()` / `section-name()` fuer Kolumnentitel.

### Gebuendelte OFL-Fonts (offline-tauglich)

Sieben Font-Familien sind mit Penwright ausgeliefert — keine System-Installation noetig, kein Internet beim Compile:

| Familie | Kategorie | Geeignet fuer |
|---------|-----------|---------------|
| Inter | Sans | Modern / Tech / Minimal-Dokumente |
| IBM Plex Sans | Sans | Brochures, Reports, Branded Docs |
| IBM Plex Serif | Serif | Moderner editorialer Body |
| IBM Plex Mono | Mono | Code-Bloecke |
| JetBrains Mono | Mono | Code-lastige Dokumente |
| Crimson Pro | Serif | Akademischer Body, Theses |
| Spectral | Serif | Magazine, Newsletter |

### Style-Templates-Menue (Legacy)

Das alte **Dokument → Stil-Vorlagen** Submenu (Classic / Modern / Minimal / Vibrant / Elegant / Professional / Artsy) wurde in Session 22 ersetzt durch die Themes-Section im Look-Designer (öffne `style.typ`). Die MCP-Tools `penwright_list_styles` und `penwright_apply_style` funktionieren weiterhin — sie zeigen jetzt auf die neuen Theme-Presets.

---

## Versionen & Auto-Backup

Penwright haelt drei unabhaengige Schichten zur Absicherung deiner Arbeit — jede mit klar abgegrenztem Zweck:

| Schicht | Ausloeser | Zweck | Wo es lebt |
|---------|-----------|-------|------------|
| **Versionen** | Du klickst **Version speichern** | Eine benannte Kopie des offenen Kapitels | `<projekt>/versions/<Kapitel>/<Name>.typ` |
| **Auto-Backup** | Timer (konfigurierbar, Default alle 30 s) | Crash-/Hänger-Schutz — nie mehr als X Sekunden Arbeit verlieren | `<projekt>/penwright/backups/` |
| **AI-Edit-Undo** | Externe Aenderung (KI-Agent / MCP) | Schnelles Rueckgaengig der letzten AI-Aenderung | `<projekt>/.penwright/ai-snapshots/` |

Alle drei leben **innerhalb des Projektordners**, das Projekt ist also self-contained: kopierst oder verschiebst du es, wandert der vollstaendige Verlauf mit. Erreichbar sind sie alle an einem Ort — der Button **Verlauf & Wiederherstellen** im **Project**-Tab oeffnet einen Hub mit je einem beschrifteten Abschnitt.

### Eine Version speichern

Im **Project**-Tab, mit einer `.typ`-Datei im aktiven Tab:
1. Der Vorschlagsname ist `Dateiname_V1_Jahr_Monat_Tag`. Du kannst ihn aendern.
2. Klick **Version speichern**

Die Kopie ist eine Datei: `versions/<Kapitelpfad>/<Name>.typ`. Sie steht unter diesem Kapitel. Das **⋮**-Menue an der Zeile oeffnet sie zum Lesen oder Bearbeiten, benennt sie um, loescht sie oder macht sie zur Hauptfassung.

**Zur Hauptfassung** tauscht die beiden Texte. Die Version behaelt ihren Namen und enthaelt danach den bisherigen Kapiteltext.

### Verlauf & Wiederherstellen

**Verlauf & Wiederherstellen** listet die Kapitelversionen nicht. Die stehen im Project-Tab. Das Fenster hat zwei Netze:

- **Auto-Backups** — zeitliche Kopien der `.typ`- und `.bib`-Dateien. **Wiederherstellen** setzt das Projekt auf diesen Zeitpunkt zurueck, nach einer Bestaetigung.
- **KI-Aenderungen** — der vorherige Text einer Datei, bevor ein Agent sie ueberschrieben hat. **Letzte rueckgaengig** holt diese eine Datei zurueck.

Das Zahnrad an den Auto-Backups setzt das Intervall (10 s – 5 min), wie viele Backups bleiben und wie viele KI-Snapshots bleiben.

### Auto-Backup

Der Abschnitt **Auto-Backups** in **Verlauf & Wiederherstellen** listet jeden automatischen Snapshot:
- Jedes Backup ist ein vollstaendiger Snapshot aller `.typ`- und `.bib`-Dateien zum Zeitpunkt
- **Wiederherstellen** stellt ein Backup in den Working-Tree zurueck (mit Bestaetigung — vorher Version speichern, falls du den jetzigen Stand nicht verlieren willst)
- Das **Zahnrad-Icon** an diesem Abschnitt oeffnet die Einstellungen: Backup-Intervall (10 s – 5 min), maximale Anzahl gespeicherter Backups (10 / 30 / 100 / 1000), maximale AI-Edit-Snapshots

### AI-Edit-Undo

Wenn ein externes Tool (ein KI-Agent, der MCP-Server, …) eine Datei im Projekt aendert, wird der vorherige Inhalt **vor** der Aenderung gesichert — fuer jede Datei, nicht nur fuer die gerade geoeffnete. Geh sie einzeln im Abschnitt **KI-Aenderungen** von **Verlauf & Wiederherstellen** zurueck (oder ueber den Menue-Eintrag **Undo AI Edit**). Snapshots ueberleben App-Neustarts (sie liegen in `.penwright/ai-snapshots/`), und die KI sieht genau dieselbe Liste: sie kann sie lesen und ihre eigene letzte Aenderung zuruecknehmen.

### Derselbe Ordner auf einem anderen Geraet

`versions/`, die Backups und die KI-Snapshots liegen im Projekt. Kopierst du den Ordner, oder synchronisiert Dropbox ihn, sieht das iPad dieselben Kapitel und dieselben Versionen — inklusive offline gerenderter Typst-Live-PDF-Vorschau, PDF-Export in den Projektordner und projektweiter Suche (`Cmd+Shift+F`). Kehrt das iPad nach Änderungen am Mac in den Vordergrund zurück, lädt Penwright geänderte Kapitel automatisch nach; entstehen gleichzeitige Änderungen oder eine Dropbox-Konfliktkopie (`In Konflikt stehende Kopie` / `conflicted copy`), bietet Penwright auf Mac und iPad einen Zeilen-Vergleichsdialog und archiviert die jeweils andere Fassung sicher unter `versions/`. Penwright schiebt keinen Git-Remote.

---

## File Watcher

Externe Dateiaenderungen (z. B. durch einen KI-Agenten oder den MCP-Server) werden automatisch erkannt:
- Aktuelle Datei geaendert -> Editor updatet sofort
- `.bib` geaendert -> Citations werden neu geladen
- Dateien hinzugefuegt/geloescht -> File-Tree refresht
- Eigene Saves werden ignoriert (3s Schutzfenster)
- Der `.penwright/`-Ordner wird vom Watcher ausgeschlossen, damit Backups keine Refresh-Schleifen ausloesen

Zum Rueckgaengig-Machen von AI-Edits siehe Abschnitt [Versionen & Auto-Backup](#versionen--auto-backup).

---

## Rechtschreibpruefung

- **Automatisch aktiv:** nutzt den eingebauten Electron-Spellchecker (Hunspell)
- **Sprachsynchronisation:** Sprache wird aus `#set text(lang: "de")` im Typst-Dokument gelesen
- **Dynamischer Wechsel:** aendert sich mit der Dokumentsprache in den Document Settings
- **Rechtsklick auf Fehler:** Kontextmenue mit bis zu 5 Korrekturvorschlaegen + "Add to Dictionary"
- **Unterstuetzte Sprachen:** en, de, fr, es, it, pt, nl, sv, da, nb, fi, pl, ru

---

## PDF-Viewer

- `.pdf`-Dateien aus der Sidebar per Klick im integrierten Viewer oeffnen
- **Virtualisiertes Rendering:** nur sichtbare Seiten werden gerendert (performant auch bei grossen PDFs)
- **Text markieren & kopieren:** TextLayer ueber dem Canvas ermoeglicht Cmd+C
- Header mit Dateiname, Seitenzahl und Close-Button
- Ideal zum Lesen von Quellen in `sources/`

---

## Auto-Save & Status

- Edits werden nach 1 Sekunde automatisch gespeichert
- Status Bar (unten rechts) zeigt jederzeit:
  - **Wortzahl + Lesezeit** des aktiven Dokuments (z. B. *1.247 Wörter · 5 Min Lesezeit*) — live waehrend du tippst, mit 200 Woertern pro Minute. Code-Bloecke und rohe Typst-Bloecke werden nicht mitgezaehlt, damit der Wert sinnvoll bleibt.
  - **Save-Status:** "Unsaved" (orange) oder "Saved 14:35"
  - **Dateiname** des aktiven Tabs
- Warnung beim Schliessen bei ungespeicherten AEnderungen
- **Crash Recovery:** Auto-Backups werden nach `<projekt>/.penwright/backups/<timestamp>/` geschrieben (Intervall konfigurierbar, Default 30 s). Wenn die App abstuerzt und das juengste Backup neuer ist als die zuletzt gespeicherte Datei auf der Platte, bietet Penwright beim Wiederoeffnen des Projekts an, den Backup-Stand zurueckzuholen. Details siehe [Versionen & Auto-Backup](#versionen--auto-backup).

---

## Persistenz

Penwright trennt zwei Arten von Zustand: **App-Einstellungen**, die global zur Installation gehoeren, und **Projekt-Zustand**, der mit jedem Projektordner mitwandert.

**Global** (im OS-User-Data-Ordner):
- Fenster-Position & -Groesse
- Panel-Zustaende (Sidebar/Preview offen/zu, Groessen, aktiver Tab)
- Recent Projects (die letzten 10 Projektordner — tote Eintraege werden automatisch gefiltert)
- Onboarding-Flag (Welcome-Screen "Don't show again")
- Zotero `.bib`-Pfad
- Auto-Backup-Konfiguration (Intervall, Max-Anzahl Backups, Max-AI-Snapshots)

**Pro Projekt** (im Projektordner):
- Kapitelversionen (`versions/`)
- Auto-Backups (`.penwright/backups/`)
- AI-Edit-Snapshots (`.penwright/ai-snapshots/`)
- Chat-Gespraeche in der App (`.penwright/cursor-agent/`)
- Claude Code Skills (`.claude/skills/`)

Die App **startet immer am Start Screen** — kein Auto-Reopen. Bewusste Designentscheidung, damit das OEffnen von Penwright dich nie mit einem Projekt ueberrascht, mit dem du gar nicht arbeiten wolltest.

---

## Lizenz

**Penwright ist für alle kostenlos, inklusive Unternehmen — alle Funktionen, dauerhaft, inklusive der kompletten MCP-/KI-Integration.** Kein Key, kein Account, kein Zeitlimit.

Der Quelltext ist öffentlich, damit er gelesen und für den eigenen Gebrauch gebaut werden kann. Du darfst die Anwendung **nicht** weitergeben und ihren Quelltext **nicht** in ein anderes Projekt übernehmen. Details: die `LICENSE.md` in der App (PolyForm Strict plus zusätzliche Erlaubnis für Nutzung und Eigenbau).

---

## About-Dialog

Erreichbar ueber:
- **macOS:** `Penwright -> About Penwright`
- **Windows/Linux:** `Help -> About Penwright`

Der Dialog zeigt:
- App-Version und Logo
- System-Info: Platform + Architektur, Electron / Chromium / Node Versionen
- Links: User Guide, Website, Report Issue
- **Copy Diagnostics** — kopiert Version + Platform + Electron-Stack in die Zwischenablage. Hilfreich wenn du ein Issue meldest.

---

## Chat in der App

Der Chat lebt **in Penwright**, unter dem Editor. Du schreibst; der Agent bearbeitet das offene Projekt. Dafuer brauchst du weder Cursor IDE noch Claude Desktop — die bleiben optional (siehe [MCP Server](#mcp-server--ki-integration-mit-claude-desktop--co)).

Penwright verkauft keine Tokens. Der Chat nutzt **dein Cursor-Konto**. Ohne Anmeldung bleibt der Rest der App unveraendert.

### Anmelden

1. **Dokument → Dokument-Einstellungen…** (oder **Penwright → Einstellungen** / `Cmd+,`) und den Abschnitt **Cursor** — oder den Anmelden-Button im leeren Chat.
2. Im Browser anmelden. Penwright speichert einen Key (rund 90 Tage). Die Anmeldung in der Cursor-IDE ist eine andere; diese hier brauchst du einmal.
3. Modell, Fast und Thinking-Aufwand stellst du im Chat-Dropdown neben Agent / Plan ein. Die Wahl bleibt auf diesem Rechner.

Die Nutzung geht auf dein Cursor-Abo. Penwright bleibt kostenlos.

### Chat oeffnen

- **Ansicht → Chat umschalten** (`Cmd+J`)
- Ein Projekt muss offen sein — der Agent arbeitet in diesem Ordner und legt selbst keine Ordner an.

Das Panel ist nur so breit wie der Editor. Die PDF-Vorschau bleibt vollhoehe.

### Eine Nachricht schreiben

- Das Eingabefeld sitzt in einer gemeinsamen, abgerundeten Composer-Karte und **wächst beim Tippen automatisch mit** (ab etwa der Hälfte der Chat-Höhe scrollt es intern weiter).
- **Enter** sendet, **Shift+Enter** fügt eine neue Zeile ein.
- **+** links in der Eingabekarte hängt Dateien an (Bilder, PDFs, `.typ`, …). Mit **@** öffnet sich direkt über der Karte ein Auswahlmenü für Kapitel oder Dateien im Projekt.
- Das **Modus-/Modell-Dropdown** (`Agent · Modell ▾`) wählt Modus (**Agent** arbeitet direkt am Projekt, **Plan** denkt zuerst), Modell, Tempo und Thinking-Aufwand.
- Rechts in der Eingabekarte sitzen das **Kontext-Zusammenfassen**-Symbol und der runde **Senden- (`↑`) bzw. Stopp-Button (`■`)**. Während einer laufenden Antwort kannst du bereits eine Rückmeldung eintippen und per **Nachreichen** einreihen.
- Rechtsklick auf eine Markierung im Editor → **In Chat einfügen**, um genau diese Textstelle an deine Nachricht anzuheften.

Der Editor aktualisiert sich, wenn Dateien auf der Platte aendern — derselbe Watcher wie bei Cursor IDE oder Claude. Design-Aenderungen gehen weiter durch Kompilieren-dann-Behalten; ein kaputter Look wird zurueckgerollt. KI-Edits landen auf demselben Undo-Stapel wie jeder andere Agent (**Verlauf & Wiederherstellen → KI-Aenderungen**).

### Mehrere Chats in einem Projekt

Jedes Projekt kann viele Gespraeche haben:

- **+** in der Chat-Leiste startet einen neuen leeren Chat (und einen neuen Tab).
- Die **Uhr** oeffnet den Verlauf aller Chats dieses Projekts. × loescht einen.
- Die **Tabs** unten wechseln zwischen den offenen Chats (hoechstens sieben). Ein Tab schliessen blendet ihn nur aus; das Gespraech bleibt in der History.

Der Titel ist die erste Nachricht, die du geschickt hast. Die Chats liegen in `<projekt>/.penwright/cursor-agent/` — sie wandern mit dem Ordner, nicht mit dem Geraet. Projekt kopieren, Chats kopieren.

Stopp eine laufende Antwort, bevor du den Chat wechselst oder einen neuen startest.

---

## MCP Server — KI-Integration mit Claude Desktop & Co.

Penwright enthaelt einen eingebauten MCP-Server (Model Context Protocol). Der **Chat in der App** nutzt ihn automatisch. Denselben Server koennen **Cursor IDE**, **Claude Desktop**, **Claude Code** oder **Codex Desktop** nutzen, wenn du diese Apps bevorzugst.

> **Hinweis:** Der MCP-Server ist **fuer alle freigeschaltet** — alle 65 Tools, ohne Key, ohne Zeitlimit. Siehe [Lizenz](#lizenz). Der Chat in der App braucht zusaetzlich ein Cursor-Konto (das ist Cursors Abrechnung, keine Penwright-Sperre).

### Einrichtung: Cursor (Standard)

Beim Start schreibt Penwright sich in **`~/.cursor/mcp.json`** (global, jeder Workspace auf diesem Rechner). Cursor-Fenster neu laden oder den Server unter **Settings → Tools & MCP** einmal aus- und wieder einschalten, falls die Tools nicht erscheinen.

Bestaetigen oder erneut registrieren: **Hilfe → MCP-Verbindung…**.

### Was kann der MCP-Server?

Die KI kann ueber den MCP-Server (65 Tools):
- **Ein komplettes Projekt aus einem Preset anlegen** (`penwright_list_presets` + `penwright_create_from_preset`) — designter Startpunkt inkl. Platzhalter-Text, statt bei null anzufangen; Magazin-Presets mit eigenem Layout pro Kapitel
- Typst-Dokumente oeffnen, lesen, bearbeiten und verifizieren (`compile` ist reiner Verifier; das Schreiben von Artefakten uebernehmen die Export-Tools)
- **Die Seite sehen.** `penwright_render_page` rendert eine Seite des kompilierten PDFs als Bild und gibt sie zurueck — die KI kann Abstaende, Ueberlaeufe, Farben und die Position einer Ueberschrift beurteilen, statt sie aus dem Quelltext zu erraten
- **Die Bausteine nachschlagen, die dein Projekt selbst definiert** (`penwright_list_project_macros`) — derselbe Katalog, den dir das ＋-Menue zeigt, begrenzt auf die Datei, in der gearbeitet wird
- Dokument-Einstellungen aendern (Schriftart, Groesse, Sprache, Raender …) und Style-Templates anwenden
- Kapitel und Bibliographie End-to-End verwalten (inkl. anker-basierter Inserts fuer Comments, Footnotes, Cross-References)
- Projektweite Suche und Bulk-Replace mit Versions-Sicherheitsnetz (Whole-Word funktioniert dank Lookarounds auch bei `@citekey`-Backlinks)
- Quell-PDFs in `sources/` per Citekey nachschlagen
- Versionen speichern / auflisten / anzeigen / wiederherstellen — im selben Vokabular wie das Project-Panel
- **Dasselbe Sicherheitsnetz lesen, das du siehst** — die automatischen Backups auflisten und lesen, die rueckgaengig machbaren Aenderungen auflisten und die letzte zuruecknehmen (`penwright_list_backups` / `read_backup` / `list_edits` / `undo_last_edit`). Ein Backup wiederherzustellen bleibt deine Entscheidung: die KI verweist dich auf „Verlauf & Wiederherstellen", statt alte Inhalte selbst zurueckzuschreiben
- PDF, druckfertiges PDF (Beschnitt + Schnittmarken) und DOCX exportieren (DOCX mit echten Word-Styles + Live-Multilevel-Numbering, rendert Abbildungen, Display-Math, Tabellen, Cross-References, Fussnoten und Callouts; reiner Design-Code wird uebersprungen)
- Markdown importieren und Bilder einfuegen (Content-Hash-Dedup + Figure-Builder)
- Die gesamte Design-Surface fernsteuern — Themes / Palettes / Layouts / Fonts wechseln, Design-Elemente (24 Stueck inkl. Drop-Cap, Pull-Quote-Varianten, Article-Opener, Section-Opener, Image-Galleries inkl. asymmetric, Image-Overlay, Stats-Box, Photo-Caption-Wrap, Magazine-Cover, Full-Bleed-Image, Spread-Opener, Margin-Note, Spread-Image) anker-basiert einfuegen, per-Chapter Section Styles (Magazin-Rubriken: feature / interview / essay / …) zuweisen, NL-Intents (`brochure` / `magazine` / `thesis` / …) auf passende Theme+Layout-Kombis mappen
- Zwischen Projekten wechseln, Git-Operationen ausfuehren, Skill-Prompts abfragen (typst-reference / penwright-conventions / research-workflow / writing-style / design-conventions)

**Dieselben Zusagen wie in der App.** Jede Design-Aenderung der KI wird zuerst in eine Zwischenkopie geschrieben, probeweise kompiliert und nur behalten, wenn das Dokument weiterhin kompiliert — sonst steht das Projekt exakt so da wie vorher, und du erfaehrst warum. Von jeder Datei, die die KI ueberschreibt, wird vorher der bisherige Inhalt gesichert, in dieselbe Liste **KI-Aenderungen**, die du in „Verlauf & Wiederherstellen" durchgehen kannst.

**Zwei Dinge haben bewusst kein Tool, statt still zu scheitern:** eine bestehende Baustein-Instanz zu bearbeiten (die Karte mit ihrem Formular gibt es, weil *du* kein Typst schreiben kannst — die KI schreibt es direkt), und den Web-Export (der liegt unter **Datei → Ins Web exportieren (HTML)… (HTML)…**, und die Export-Tools sagen das, damit die KI dich aufs Menue verweist).

### Einrichtung: Auto-Setup-Wizard (macOS & Windows)

Penwright bietet automatisch an, Claude Desktop zu verbinden — du musst keine JSON-Datei selbst editieren. Voraussetzungen:

- **Claude Desktop installiert** unter `/Applications/Claude.app` bzw. `~/Applications/Claude.app` (macOS) oder am ueblichen `%LOCALAPPDATA%`-Ort (Windows)

**Ablauf:**

1. Wizard erscheint nach ein paar Sekunden automatisch (oder ueber `Hilfe → "Mit Claude Desktop verbinden…"`)
2. Klick auf **„Jetzt verbinden"**
3. Im Hintergrund:
   - Das Server-Binary wird aus dem .app-Bundle nach `~/Library/Application Support/Penwright/mcp-server/penwright-mcp` kopiert
   - `~/Library/Application Support/Claude/claude_desktop_config.json` bekommt einen `Penwright`-Eintrag — andere bestehende MCP-Server bleiben unangetastet, ein Backup deiner alten Config wird angelegt
4. **Claude Desktop neu starten** — die Penwright-Tools erscheinen automatisch

**Standalone:** der MCP-Server laeuft als eigener Prozess, **unabhaengig von der Penwright-App**. Du kannst Penwright beenden, Claude weiterhin nutzen, Penwright spaeter wieder oeffnen — die Reihenfolge ist egal.

**Idempotenz:** wiederholtes Ausfuehren ist sicher — kein Duplikat-Eintrag.

### Einrichtung: Manuell (Linux, oder Power-User)

Auf Linux gibt es kein Claude Desktop, deshalb laeuft der Wizard dort nicht. Auf macOS / Windows kannst du auch manuell konfigurieren, wenn du moechtest:

**Schritt 1:** Im Penwright-Repo das Server-Binary bauen (einmalig):

```bash
npm run build:mcp-binary       # nur Host-Arch
# oder
npm run build:mcp-binary:all   # arm64 + x86_64
```

Output: `dist/mcp/bin/penwright-mcp-<arch>` (~64 MB Single-File-Binary, kein Node noetig).

Alternativ kannst du den klassischen Node-Pfad nehmen (erfordert Node ≥ 20 auf der Maschine):

```bash
npm run build:mcp   # → dist/mcp/server.mjs
```

**Schritt 2:** Konfigurationsdatei oeffnen:

- **Cursor:** `~/.cursor/mcp.json`
- **Claude Desktop macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Claude Desktop Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

**Schritt 3:** Penwright als MCP-Server eintragen. Mit Standalone-Binary (empfohlen):

```json
{
  "mcpServers": {
    "Penwright": {
      "command": "/PFAD/ZU/vswrite-desktop/dist/mcp/bin/penwright-mcp"
    }
  }
}
```

Oder via Node + `.mjs`:

```json
{
  "mcpServers": {
    "Penwright": {
      "command": "node",
      "args": ["/PFAD/ZU/vswrite-desktop/dist/mcp/server.mjs"]
    }
  }
}
```

**Schritt 4:** Claude Desktop neu starten.

### Benutzung

Nach dem Neustart sieht Claude die Penwright-Tools. Du kannst direkt in Claude Desktop sagen:

- *"OEffne mein Thesis-Projekt in /Users/.../my-thesis"*
- *"Zeig mir den Inhalt meines Typst-Dokuments"*
- *"AEndere die Schriftgroesse auf 12pt und die Sprache auf Englisch"*
- *"Kompiliere mein Dokument und zeig mir die Fehler"*
- *"Exportiere das Dokument als PDF nach ~/Desktop/thesis.pdf"*

Claude nutzt dafuer automatisch die Penwright-Tools im Hintergrund. Alle Pfade werden gegen das Projekt-Verzeichnis validiert — der Agent kann nicht versehentlich aus dem Projekt ausbrechen.

### Projekt wechseln

Du musst die Config **nicht** jedes Mal aendern, wenn du das Projekt wechselst. Sag Claude einfach:

*"Wechsle zum Projekt /Users/.../anderes-projekt"*

Claude ruft dann `penwright_set_project` auf und arbeitet ab sofort mit dem neuen Projekt.

### Verfügbare Tools (65)

Volle Referenz mit Parameter-Schemata, Return-Shapes und End-to-End-Workflow-Beispielen liegt in [mcp-server.md](mcp-server.md). Hier alle 65 Tools mit Ein-Satz-Beschreibung, gruppiert nach Kategorie:

**Projekt & Dateien (5)**

- `penwright_set_project` — Setzt das aktive Projekt-Verzeichnis; auto-detected `main.typ` / `document.typ`. Easy-Writing-Ordner (`project.yaml` + `.mdx`) werden aus dem Manuskript gesetzt, ohne es umzuschreiben. Muss als Erstes aufgerufen werden.
- `penwright_list_files` — Liefert den Projekt-Dateibaum (`.typ`, `.bib`, `.md`, `.yaml`, `.json`, `.pdf`, Bilder).
- `penwright_read_file` — Liest eine Datei im Projekt; Text-Inhalt als String, Binaer-Dateien als Base64.
- `penwright_write_file` — Schreibt Inhalt in eine Datei im Projekt; erzeugt Parent-Ordner automatisch.
- `penwright_create_project` — Legt ein neues Typst-Projekt aus einer Vorlage an (`document`, `thesis`, `paper`, `letter`, `book`, `magazine`). Die `magazine`-Vorlage ist fuer die [ai-magazine-designer](https://github.com/renejes/ai-magazine-designer)-Pipeline.

**Presets — fertige Projekt-Starter (2)**

- `penwright_list_presets` — Listet alle Built-in-Presets (fertige, designte Projekte mit Platzhalter-Text) auf — `id` / `type` / `label` / `tagline`, optional nach `type` gefiltert (magazine, report, cookbook, portfolio, thesis …).
- `penwright_create_from_preset` — Legt ein neues Projekt aus einem Preset an: kopiert den kompletten Ordner (Design + Makros + Assets + Lorem) und wechselt auf die Startdatei. Bevorzugt gegenueber `create_project`, wenn ein designter Startpunkt gewuenscht ist — Magazin-Presets bringen pro Kapitel ein eigenes Layout mit.

**Dokument-Operationen (5)**

- `penwright_get_document` — Liefert das aktuelle Dokument (Inhalt, Pfad, Projekt-Verzeichnis, Word-Count).
- `penwright_open_file` — OEffnet eine `.typ`-Datei als aktuelles Dokument; Pfad absolut oder projekt-relativ.
- `penwright_update_document` — Ersetzt den Inhalt des aktuellen Dokuments und speichert auf Disk.
- `penwright_compile` — Verifiziert dass das Dokument fehlerfrei kompiliert; nur PDF, Artefakt wird wieder geloescht — fuer Real-Output `export_pdf` / `export_docx` benutzen.
- `penwright_render_page` — Rendert eine Seite des kompilierten PDFs als Bild und gibt sie zurueck, damit die KI das Layout *sieht* statt es aus dem Quelltext zu erschliessen. Max. 2 Seiten pro Aufruf.

**Settings (2)**

- `penwright_get_settings` — Liest die Document-Settings (Sprache + Bibliographie-Stil; alles andere lebt seit Phase A im Design-Editor).
- `penwright_update_settings` — Aendert Document-Settings; nur uebergebene Keys werden modifiziert.

**Design (16) — Themes, Layouts, Palette, Fonts, Elements, Section Styles, Selection-Handoff**

Die strukturierte Design-Surface — der visuelle Look-Designer (öffne `style.typ`). Schreibt direkt nach `.penwright/style.json`, regeneriert `style.typ`, stellt sicher dass die Root-`.typ`-Datei `#import "style.typ": *` + `#show: apply-style` ganz oben hat. Theme-/Layout-Swaps preservieren `style.custom.preamble` (User-Escape-Hatch-Code) und `style.sections` (per-Chapter Section Styles).

- `penwright_get_style` — Liefert das vollstaendige `ProjectStyle`-JSON (colors / fonts / scale / layout / headings / elements / custom).
- `penwright_update_style` — Partial-Patch mit Deep-Merge und Per-Leaf-Sanitizer; ungueltige Werte fallen auf den alten zurueck.
- `penwright_list_styles` — Listet die sechs Built-in-Themes (Classic Academic, Modern Tech, Editorial Magazine, Minimal, Marketing Brochure, Thesis).
- `penwright_apply_style` — Wendet ein Theme an; ersetzt colors/fonts/scale/layout/headings/elements, behaelt `custom.preamble`.
- `penwright_list_layouts` — Liefert die acht Layout-Presets (A4 portrait/landscape, Magazine 2-col, Newsletter 3-col, A5 Booklet, Magazine Editorial, A2 Poster, Magazin (Druck) · A4 + 5 mm Beschnitt).
- `penwright_apply_layout` — Tauscht nur `layout.*` (+ optional `scale.base`) — Theme, Farben, Fonts bleiben.
- `penwright_list_fonts` — Liefert die sieben gebuendelten OFL-Fonts mit family / category / description.
- `penwright_apply_palette` — Setzt die 5-Farb-Palette via `presetId` oder per-Slot-Hex-Overrides (kombinierbar).
- `penwright_list_design_elements` — Library der **24** parametrischen Snippets inkl. Param-Beschreibung — Banner, Sidebar, Pull-Quote (regular / Display / Block), Callout, Hero, Divider (regular / Asterisks / Ornament), Drop-Cap, Article-Opener, Section-Opener, Gallery 2-up / 3-up / asymmetric, Image-Overlay, Stats-Box, Photo-Caption-Wrap, Magazine-Cover, Full-Bleed-Image, Spread-Opener, Margin-Note, Spread-Image.
- `penwright_insert_design_element` — Fuegt ein Element an einem Anker ein; Snippets referenzieren `style-colors.*` / `style-fonts.*` und re-themen automatisch.
- `penwright_generate_layout` — Hoch-Level-NL-Komposit: `intent: "magazine"` waehlt z.B. Editorial-Theme + Magazine-Editorial-Layout + optionalen Hero.
- `penwright_list_section_styles` — Per-Chapter-"Rubriken": die fuenf Presets (feature / interview / essay / photo-essay / department), die definierten Varianten + welche Kapitel welche nutzen.
- `penwright_define_section_style` — Section-Overlay anlegen/aendern (aus Preset und/oder explizite accent / fonts / columns / heading-Overrides); regeneriert ein `#let <id>-style` pro Variante.
- `penwright_apply_section_style` — Variante einem Kapitel zuweisen (injiziert das scoped `#show`; auto-definiert Preset falls noetig). Restyled nur dieses Kapitel; Page-Geometrie bleibt dokument-level.
- `penwright_clear_section_style` — Section-Opt-in aus einem Kapitel entfernen.
- `penwright_get_selection` — Design-with-AI-Handoff: liest die gepinnte Editor-Auswahl aus `.penwright/selection.json` (Anker-Text + Occurrence + Design-Snapshot); der Agent handelt an der Anker-Stelle, der Watcher loescht den Pin nach der externen Aenderung.

**Kapitel & Struktur (6)**

- `penwright_get_chapters` — Liefert die `#include`-Struktur (Reihenfolge, Pfade, ob Dateien existieren).
- `penwright_reorder_chapters` — Aendert die Reihenfolge der `#include`-Statements im Hauptdokument.
- `penwright_add_chapter` — Legt eine neue Kapitel-Datei in `chapters/` an und fuegt einen `#include` ein.
- `penwright_remove_chapter` — Entfernt einen `#include`-Eintrag aus dem Hauptdokument; die Datei selbst bleibt.
- `penwright_merge_document` — Loest alle `#include`-Statements rekursiv auf und liefert das fertige Gesamtdokument als String (read-only).
- `penwright_split_document` — Splittet das aktuelle Dokument an `=` Heading-1-Grenzen in einzelne Kapitel-Dateien.

**Bibliographie & Citations (3)**

- `penwright_get_citations` — Liefert alle BibTeX-Eintraege aus den `.bib`-Dateien im Projekt.
- `penwright_add_citation` — Fuegt einen BibTeX-Eintrag zu `references.bib` hinzu; legt Datei und `#bibliography`-Statement bei Bedarf an.
- `penwright_ensure_bibliography` — Stellt sicher dass das Projekt eine `references.bib` und einen `#bibliography`-Eintrag hat.

**Cross-References, Footnotes & Bausteine (4)**

- `penwright_list_project_macros` — Liefert die Bausteine, die dieses Projekt selbst definiert (seine eigenen `#let`-Makros), mit Parametern, dem Kommentar darueber als Label und dem Fundort. Mit `targetFile` nur das, was dort aufrufbar ist.
- `penwright_list_labels` — Liefert alle `<label>`-Definitionen im Projekt mit Typ-Klassifikation (figure / table / equation / heading / other) und Caption-Vorschau.
- `penwright_insert_reference` — Fuegt eine Typst-Cross-Reference (`@label`) an einem Anker ein; validiert dass das Label existiert und schlaegt aehnliche vor.
- `penwright_add_footnote` — Fuegt eine Typst-Footnote (`#footnote[…]`) an einem Anker ein; mit Klammer-Balance-Check fuer den Body.

**Comments & Annotations (4)**

- `penwright_list_comments` — Listet alle Penwright-Comments (oder nur die einer Datei); Comments leben als `.md`-Dateien in `comments/` und werden nie kompiliert.
- `penwright_add_comment` — Legt einen Comment an einem Verbatim-Anker an; generiert ID, Frontmatter und Offset-Hints.
- `penwright_resolve_comment` — Markiert einen Comment als „erledigt" (oder hebt das wieder auf); Eintrag bleibt im Projekt erhalten.
- `penwright_delete_comment` — Loescht einen Comment endgueltig (entfernt die `.md`-Datei).

**Versionen, Backups & Rueckgaengig (8) — entspricht „Verlauf & Wiederherstellen"**

- `penwright_save_version` — Speichert eine benannte Version des offenen Kapitels (oder von `file`). Die lebende Datei bleibt. Die Kopie liegt unter `versions/<Kapitel>/<Name>.typ`.
- `penwright_list_versions` — Listet diese Versionen, gruppiert nach Kapitel. Jeder Eintrag ist `{ name, path }`.
- `penwright_show_version` — Liest eine Versionsdatei. `path` kommt aus der Liste.
- `penwright_restore_version` — Tauscht diese Version mit der lebenden Kapiteldatei. Die Version behält ihren Namen und enthält danach den bisherigen Kapiteltext. Verlangt `confirm: true`.
- `penwright_list_backups` — Listet die automatischen Backups des Projekts (zeitgesteuerte Snapshots aller Textdateien, neueste zuerst) — das Absturz-Netz, verschieden von Versionen und von Edit-Snapshots.
- `penwright_read_backup` — Liest, was in einem Backup steckt: die Dateiliste oder den Inhalt einer Datei. Nur lesend — das Wiederherstellen bleibt deine Entscheidung in „Verlauf & Wiederherstellen".
- `penwright_list_edits` — Listet die rueckgaengig machbaren Edit-Snapshots: den vorherigen Stand jeder Datei, die Penwright oder der Server ueberschrieben hat, neueste zuerst. Dieselbe Liste wie der Abschnitt **KI-Aenderungen**.
- `penwright_undo_last_edit` — Stellt den neuesten Edit-Snapshot wieder her, fuer eine Datei oder fuer das zuletzt Geschriebene. Mehrfach aufrufen, um weiter zurueckzugehen.

**Discovery — Suche & Quellen (3)**

- `penwright_search_project` — Sucht in allen `.typ`-Dateien (optional `.bib`); whole-word funktioniert dank Lookarounds auch bei `@citekey`-Backlinks; max. 1000 Treffer.
- `penwright_replace_in_project` — Ersetzt alle Vorkommen einer Suche projektweit; **destruktiv** — vorher `save_version` aufrufen.
- `penwright_find_source_for_citation` — Sucht die PDF zu einem Citekey (`file`-Feld in `references.bib` / `zotero.bib`, Anhangordner, Zotero-API, dann `sources/`).
- `penwright_search_sources` — Durchsucht alle Paper der Projekt-`.bib`-Dateien (`references.bib`, `zotero.bib`), auch noch nicht zitierte. Liefert Citekey, Seite und den Absatz um die Fundstelle.
- `penwright_read_source` — Liest ein kurzes Seitenfenster eines dieser Paper.

**Export (3)**

- `penwright_export_pdf` — Kompiliert und exportiert als PDF; Output-Pfad muss im Projekt liegen, Konvention `exports/<name>.pdf`.
- `penwright_export_print` — Exportiert ein PDF fuer die Druckerei: uebergrosse Seite mit Beschnitt, Schnittmarken in den Ecken, Doppelseiten mit Bundzuwachs. RGB — die Druckerei konvertiert nach CMYK. Nur das ganze Dokument; die Kapitelauswahl liegt im Export-Dialog der App. Schreibt nur temporaere Dateien und aendert das Projekt-Design nie.
- `penwright_export_docx` — Exportiert als DOCX mit echten Word-Styles (Heading1-6, Quote, CodeBlock, Caption …) und Live-Multilevel-Numbering — der Betreuer kann in Word umordnen und die Nummern aktualisieren sich. Rendert auch die reichen Konstrukte: Abbildungen → Bild + „Abbildung N"-Caption, `#figure(table())` → echte Word-Tabelle, Display-Math + SVG → Bilder via gebundeltem Typst, `@fig/@tbl/@eq`-Cross-Refs → aufgeloest, Fussnoten → echte Word-Fussnoten, Callouts → Akzent-Box; reiner Design-/Layout-Code wird uebersprungen statt geleakt (DOCX = Manuskript, PDF = Design).

**Import & Assets (2)**

- `penwright_import_markdown` — Konvertiert Markdown/MDX zu Typst und schreibt in eine Projekt-Datei; inline-Markdown oder `srcPath` zu einer `.md` / `.mdx`-Datei. Ein Easy-Writing-Ordner wird über `penwright_set_project` geöffnet, nicht hier geflattet.
- `penwright_add_image` — Importiert ein Bild nach `assets/` (Content-Hash-Dedup), baut den Typst-Snippet (mit optionaler Caption + Label → `#figure(…)`) und kann ihn direkt am Anker einfuegen.

Alle datei-beruehrenden Tools laufen ueber `resolveInsideProject` — symlink-aware, blockiert `../`-Traversal. Anker-basierte Tools (`add_comment` / `insert_reference` / `add_footnote` / `add_image`) nehmen einen `afterText`/`anchor` plus optional einen 1-basierten `occurrence`, wenn der Anker mehrfach vorkommt — der Agent muss keine Offsets selbst berechnen.

Der MCP-Server bietet zusaetzlich fuenf **Prompts** (`typst-reference`, `penwright-conventions`, `research-workflow`, `writing-style`, `design-conventions`), gespeist aus den deployed `.claude/skills/<name>/SKILL.md`-Dateien:

- **typst-reference** — Typst-Sprachreferenz (Syntax, Math, Layout, Cross-Refs, Footnotes, Bibliographie, gebuendelte Packages mit Code-Beispielen).
- **penwright-conventions** — Projekt-Konventionen (Ordnerstruktur, Persistenz-Schichten, Design-Surface, Comments, Cross-Refs, Mode-Toggles).
- **research-workflow** — Vier-Phasen-Workflow (Discover / Capture / Synthesize / Integrate) plus End-to-End-Recipes mit MCP-Tools.
- **writing-style** — Stil-Checkliste fuer akademische Prosa mit vier Sektionen: **Source Discipline** (nie Quellen / BibTeX-Eintraege / Zitate erfinden, Pre-Submission-Audit), **Anti-AI-Tells** (Em-Dash-Inflation, "Not just X, but Y", Dreierlisten-Reflex, Buzzwords wie `delve into`/`Landschaft`), **Aktiv-Prinzipien**, **Akademik-Konventionen** (Tempus, Hedging, Citation-Integration). Zweisprachig (EN + DE).
- **design-conventions** — Visuelle Design-Konventionen: Color-Theory (5 semantische Slots, WCAG-Kontrast-Regeln), Typografie-Pairing, Heading-Hierarchy, Layout-Patterns, "Modern Looks 2026", Anti-Patterns (z.B. mehrere Drop-Caps pro Section, doppelte Article-Opener), Workflow-Rezept fuer Composing-Design-Decisions.

---

## Keyboard Shortcuts

| Aktion | Shortcut |
|--------|----------|
| Neues Projekt | `Cmd+N` |
| Projekt oeffnen | `Cmd+O` |
| Projekt schliessen | `Cmd+Shift+W` |
| Speichern | `Cmd+S` |
| Speichern unter | `Cmd+Shift+S` |
| Suchen (aktuelle Datei) | `Cmd+F` |
| Suchen & Ersetzen (aktuelle Datei) | `Cmd+H` |
| Suchen im Projekt | `Cmd+Shift+F` |
| Kommentar hinzufuegen | `Cmd+Alt+M` |
| Cross-Reference einfuegen | `Cmd+Alt+L` |
| Sidebar ein/aus | `Cmd+Alt+B` |
| Preview ein/aus | `Cmd+Shift+P` |
| Chat ein/aus | `Cmd+J` |
| Rueckgaengig | `Cmd+Z` |
| Wiederholen | `Cmd+Shift+Z` |
| Fett | `Cmd+B` |
| Kursiv | `Cmd+I` |
| Durchgestrichen | `Cmd+Shift+X` |
| Inline-Code | `Cmd+E` |
| Link | `Cmd+K` |
| Ueberschrift 1/2/3 | `Cmd+Alt+1/2/3` |
| Bullet List | `Cmd+Shift+8` |
| Numbered List | `Cmd+Shift+7` |
| Code-Block | `Cmd+Alt+C` |
| Shortcut-Uebersicht | `Cmd+/` |

Auf Windows/Linux jeweils `Ctrl` statt `Cmd`.

---

## Crash-Berichte

Sollte Penwright einmal abstuerzen, schreibt die App lokal einen Bericht im Klartext:

- Was fuer ein Fehler aufgetreten ist
- Stack-Trace mit Datei + Zeile
- Deine letzten Aktionen (Bearbeitungs-Schritte, keine Inhalte)
- App-, OS- und Versions-Informationen

Beim naechsten Start oeffnet sich automatisch ein Dialog mit dem Bericht — du entscheidest selbst, was passiert: **In Zwischenablage kopieren**, **E-Mail vorbereiten** (oeffnet deinen Mail-Client mit `feedback@penwright.online` vorausgefuellt), **Ordner oeffnen** (zeigt alle gespeicherten Berichte im Finder) oder **Verwerfen** (loescht sie).

**Was Penwright NICHT tut:** Daten automatisch ins Internet senden. Es gibt keine externe Crash-Telemetrie, keinen Account-Login, keinen Server der mitliest. Berichte bleiben auf deinem Rechner, bis du sie aktiv weitergibst.

**Was anonymisiert wird:** Pfade wie `/Users/<Vorname>/...` werden vor dem Schreiben durch `/Users/<redacted>/...` ersetzt. Datei-Inhalte landen nie in den Berichten — nur Datei-**Endungen** und Aktions-Typen (etwa „Datei gespeichert", „Projekt geoeffnet").

**Spaeter wieder oeffnen:** Hilfe → Absturzberichte öffnen oeffnet den Ordner mit allen gespeicherten Berichten.

---

## Updates

Penwright aktualisiert sich **nicht** automatisch. Die installierte Version siehst du im About-Dialog.

Neue Versionen werden ueber den **Penwright-Newsletter** angekuendigt; die aktuelle Version laedst du von [penwright.online](https://penwright.online) und ersetzt deine installierte Kopie. Deine Projekte sind in sich abgeschlossen (alles liegt im Projektordner), ein App-Update fasst deine Arbeit also nie an.

---

## Hilfe & Support

- **User Guide (dieses Handbuch):** jederzeit im App-Menue unter **Help -> User Guide** — es ist in die App eingebaut, kein Internet noetig
- **Bugs / Feature-Wuensche:** [github.com/renejes/vswrite-desktop/issues](https://github.com/renejes/vswrite-desktop/issues) — oder im App-Menue unter **Help -> Report Issue**
- **Website:** [penwright.online](https://penwright.online)

Wenn du einen Bug meldest, hilft es sehr, im About-Dialog **"Copy Diagnostics"** zu klicken und den Output mit ins Issue zu packen — damit sieht man auf einen Blick Version und Plattform.
