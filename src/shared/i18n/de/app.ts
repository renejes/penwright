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
  navFiles: 'Dateien',
  navOutline: 'Gliederung',
  navChapters: 'Kapitel',
  navProject: 'Projekt',
  navComments: 'Kommentare',

  // Tabs
  openFilesAria: 'Geöffnete Dateien',
  closeTabAria: (name: string) => `${name} schließen`,

  // Status bar
  toggleSidebar: 'Seitenleiste umschalten',
  togglePreview: 'Vorschau umschalten',
  toggleChat: 'Chat ein-/ausblenden',
  statusProject: 'Projekt',
  statusPreview: 'Vorschau',
  statusChat: 'Chat',
  macOnly: 'Nur am Mac',
  versionReadOnly: 'Nur lesen. Diese Version wird nicht verändert.',
  versionEditing: 'Du bearbeitest diese Version. Das Kapitel ändert sich erst, wenn du sie zur Hauptfassung machst.',
  wordsLabel: (n: number) => (n === 1 ? 'Wort' : 'Wörter'),
  minRead: (m: number) => `${m} Min. Lesezeit`,
  readingTimeTitle: 'Wortanzahl · geschätzte Lesezeit bei 200 WpM',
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
      ? `${file} wurde waehrend deiner Bearbeitung anderswo geaendert. Deine Fassung wurde gespeichert; die andere liegt unter Verlauf ▸ KI-Aenderungen.`
      : 'Eine Datei wurde waehrend deiner Bearbeitung anderswo geaendert. Deine Fassung wurde gespeichert; die andere liegt unter Verlauf ▸ KI-Aenderungen.',
};
