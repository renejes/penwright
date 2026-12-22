import type { AppMessages } from '../en/app';

export const app: AppMessages = {
  // Alerts / toasts
  openFileFirst: 'Bitte zuerst eine Datei öffnen.',
  selectTextToComment: 'Bitte Text markieren, der kommentiert werden soll.',
  noProjectOpen: 'Kein Projekt geöffnet.',
  commentCreateFailed: 'Kommentar konnte nicht angelegt werden.',
  selectTextToDesign: 'Bitte Text markieren, der gestaltet werden soll.',
  pinFailed: 'Auswahl konnte nicht gepinnt werden.',

  // Navigation tabs
  navAria: 'Seitenleisten-Panels',
  menuButton: 'Menü',
  navDocument: 'Dokument',
  navFiles: 'Dateien',
  navOutline: 'Gliederung',
  navChapters: 'Kapitel',
  navSources: 'Quellen',
  navProject: 'Verlauf',
  navComments: 'Kommentare',

  // Tabs
  openFilesAria: 'Geöffnete Dateien',
  closeTabAria: (name: string) => `${name} schließen`,

  // Status bar
  toggleSidebar: 'Seitenleiste umschalten',
  togglePreview: 'Vorschau umschalten',
  statusProject: 'Projekt',
  statusPreview: 'Vorschau',
  pinSelectionForAi: 'Für KI markieren (MCP)',
  selectTextToPin: 'Bitte zuerst Text markieren.',
  selectionPinnedForAi: 'Auswahl für KI-Agenten markiert (abrufbar über penwright_get_selection).',
  macOnly: 'Nur am Mac',
  versionReadOnly: 'Nur lesen. Diese Version wird nicht verändert.',
  versionEditing: 'Du bearbeitest diese Version. Das Kapitel ändert sich erst, wenn du sie zur Hauptfassung machst.',
  wordsLabel: (n: number) => (n === 1 ? 'Wort' : 'Wörter'),
  minRead: (m: number) => `${m} Min. Lesezeit`,
  readingTimeTitle: 'Wort- & Zeichenzahl · klicken für Details und Wortziel',
  statsTitle: 'Dokumentstatistik',
  statsChapterSection: 'Aktuelles Kapitel',
  statsProjectSection: (chapters: number) => `Gesamtes Projekt (${chapters} Kapitel)`,
  statsWords: 'Wörter',
  statsCharsWithSpaces: 'Zeichen (mit Leerzeichen)',
  statsCharsNoSpaces: 'Zeichen (ohne Leerzeichen)',
  statsParagraphs: 'Absätze',
  statsReadingTime: 'Lesezeit',
  statsWordGoal: 'Wortziel',
  statsProjectWordGoal: 'Projekt-Wortziel',
  statsWordGoalPlaceholder: 'z. B. 3000',
  statsClearGoal: 'Zurücksetzen',
  agentWorking: (what: string): string => `KI: ${what}`,
  editorZoom: 'Editor-Zoom',
  editorZoomTitle: 'Editor-Zoom · zum Anpassen klicken',
  editorDesignStyled: 'Satz-Ansicht',
  editorDesignPlain: 'Manuskript',
  editorDesignTitle: 'Papierblatt & Projektdesign im Editor ein-/ausblenden (Schriften, Überschriften, Seitenmarker)',
  pageMarkerPrefix: 'S.',
  zoomOut: 'Verkleinern',
  zoomIn: 'Vergrößern',
  zoomSlider: 'Editor-Zoom-Regler',
  reset: 'Zurücksetzen',
  exporting: (fmt: string) => `Exportiere ${fmt}…`,
  unsaved: 'Nicht gespeichert',
  saved: (time: string) => `Gespeichert ${time}`,

  // Sprachumschalter
  switchLanguage: 'Sprache wechseln (Englisch / Deutsch)',

  // Hinweis, wenn ein Speichern eine gleichzeitige Aenderung ueberschrieben
  // hat. Die andere Fassung liegt als Snapshot vor — also Hinweis, kein Fehler.
  overwroteExternalChange: (file: string): string =>
    file
      ? `${file} wurde während deiner Bearbeitung anderswo geändert. Deine Fassung wurde gespeichert; die andere liegt unter Verlauf ▸ Auto & KI.`
      : 'Eine Datei wurde während deiner Bearbeitung anderswo geändert. Deine Fassung wurde gespeichert; die andere liegt unter Verlauf ▸ Auto & KI.',

  // Cloud-Sync / Dropbox Konflikte
  liveSyncConflictBanner: (file: string): string =>
    `${file} wurde extern geändert (z. B. über Dropbox), während du noch ungespeicherte Änderungen hast.`,
  cloudConflictsBanner: (count: number): string =>
    count === 1
      ? '1 Cloud-Konfliktkopie (Dropbox/Sync) im Projekt gefunden.'
      : `${count} Cloud-Konfliktkopien (Dropbox/Sync) im Projekt gefunden.`,
  conflictReviewBtn: 'Vergleichen',
  conflictDialogTitle: 'Sync-Konflikt prüfen',
  conflictLiveSubtitle: (file: string): string =>
    `${file} hat sowohl lokale als auch externe Änderungen. Wähle, wie vorgegangen werden soll — nichts geht verloren.`,
  conflictFileSubtitle: (original: string, conflict: string): string =>
    `Vergleich zwischen ${original} (aktuell) und ${conflict} (Konfliktkopie).`,
  conflictCurrentLabel: 'Aktuelle Fassung (dieses Gerät)',
  conflictIncomingLabel: 'Externe Fassung (Sync)',
  conflictIdentical: 'Beide Fassungen sind inhaltlich identisch.',
  conflictDiffStats: (added: number, removed: number): string =>
    `+${added} / −${removed} Zeilen`,
  conflictCollapsedLines: (count: number): string =>
    `… ${count} unveränderte Zeilen …`,
  conflictKeepLocal: 'Meine behalten',
  conflictUseExternal: 'Externe übernehmen',
  conflictSaveBoth: 'Beide behalten (als Version)',
  conflictKeepOriginal: 'Aktuelle behalten',
  conflictUseCopy: 'Konfliktkopie übernehmen',
  conflictMoveToVersions: 'Als Kapitelversion ablegen',
  conflictBackupHint: 'Die jeweils andere Fassung wird automatisch sicher unter „Versionen“ abgelegt.',
  conflictResolvedSaved: (versionRel?: string): string =>
    versionRel
      ? `Konflikt gelöst. Sicherungskopie liegt unter ${versionRel}.`
      : 'Konflikt gelöst.',
};
