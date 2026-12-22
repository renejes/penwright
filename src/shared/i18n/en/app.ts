/** App shell — alerts, nav tabs, status bar, trial banner (App.svelte). */
export const app = {
  // Alerts / toasts
  openFileFirst: 'Please open a file first.',
  selectTextToComment: 'Please select the text you want to comment on.',
  noProjectOpen: 'No project open.',
  commentCreateFailed: 'Could not create the comment.',
  selectTextToDesign: 'Please select the text you want to design.',
  pinFailed: 'Could not pin the selection.',

  // Navigation tabs
  navAria: 'Sidebar panels',
  menuButton: 'Menu',
  navDocument: 'Document',
  navFiles: 'Files',
  navOutline: 'Outline',
  navChapters: 'Chapters',
  navSources: 'Sources',
  navProject: 'History',
  navComments: 'Comments',

  // Tabs
  openFilesAria: 'Open files',
  closeTabAria: (name: string) => `Close ${name}`,

  // Status bar
  toggleSidebar: 'Toggle project sidebar',
  togglePreview: 'Toggle preview panel',
  statusProject: 'Project',
  statusPreview: 'Preview',
  pinSelectionForAi: 'Pin selection for AI (MCP)',
  selectTextToPin: 'Select some text first.',
  selectionPinnedForAi: 'Selection pinned for AI agents (readable via penwright_get_selection).',
  /** iPad: the control stays where it is and does not run. */
  macOnly: 'Mac only',
  versionReadOnly: 'Read only. This version is not changed.',
  versionEditing: 'You are editing this version. The chapter changes only when you make this the main text.',
  wordsLabel: (n: number): string => (n === 1 ? 'word' : 'words'),
  minRead: (m: number) => `${m} min read`,
  readingTimeTitle: 'Word & character count · click for details and word goal',
  statsTitle: 'Document statistics',
  statsChapterSection: 'Current chapter',
  statsProjectSection: (chapters: number) => `Whole project (${chapters} chapters)`,
  statsWords: 'Words',
  statsCharsWithSpaces: 'Characters (with spaces)',
  statsCharsNoSpaces: 'Characters (no spaces)',
  statsParagraphs: 'Paragraphs',
  statsReadingTime: 'Reading time',
  statsWordGoal: 'Word goal',
  statsProjectWordGoal: 'Project word goal',
  statsWordGoalPlaceholder: 'e.g. 3000',
  statsClearGoal: 'Clear',
  /** Advisory: what the connected AI is touching. Display only. */
  agentWorking: (what: string): string => `AI: ${what}`,
  editorZoom: 'Editor zoom',
  editorZoomTitle: 'Editor zoom · click to adjust',
  editorDesignStyled: 'Styled',
  editorDesignPlain: 'Plain',
  editorDesignTitle: 'Toggle page sheet & project design in editor (fonts, heading scale, page markers)',
  pageMarkerPrefix: 'p.',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  zoomSlider: 'Editor zoom slider',
  reset: 'Reset',
  exporting: (fmt: string) => `Exporting ${fmt}…`,
  unsaved: 'Unsaved',
  saved: (time: string) => `Saved ${time}`,

  // Language toggle
  switchLanguage: 'Switch language (English / German)',

  // Shown when a save overwrote a concurrent change to the same file. The
  // other version was kept as a snapshot, so this is a hint, not an error.
  overwroteExternalChange: (file: string): string =>
    file
      ? `${file} was changed elsewhere while you were editing. Your version was saved; the other one is under History ▸ Auto & AI.`
      : 'A file was changed elsewhere while you were editing. Your version was saved; the other one is under History ▸ Auto & AI.',

  // Cloud-sync / Dropbox conflicts
  liveSyncConflictBanner: (file: string): string =>
    `${file} changed externally (e.g. via Dropbox) while you have unsaved edits.`,
  cloudConflictsBanner: (count: number): string =>
    count === 1
      ? '1 cloud conflict copy (Dropbox/Sync) found in this project.'
      : `${count} cloud conflict copies (Dropbox/Sync) found in this project.`,
  conflictReviewBtn: 'Compare',
  conflictDialogTitle: 'Review sync conflict',
  conflictLiveSubtitle: (file: string): string =>
    `${file} has both local and external edits. Choose how to proceed — nothing will be lost.`,
  conflictFileSubtitle: (original: string, conflict: string): string =>
    `Comparing ${original} (current) with ${conflict} (conflict copy).`,
  conflictCurrentLabel: 'Current version (this device)',
  conflictIncomingLabel: 'External version (sync)',
  conflictIdentical: 'Both versions have identical content.',
  conflictDiffStats: (added: number, removed: number): string =>
    `+${added} / −${removed} lines`,
  conflictCollapsedLines: (count: number): string =>
    `… ${count} unchanged lines …`,
  conflictKeepLocal: 'Keep mine',
  conflictUseExternal: 'Use external',
  conflictSaveBoth: 'Keep both (as version)',
  conflictKeepOriginal: 'Keep current',
  conflictUseCopy: 'Use conflict copy',
  conflictMoveToVersions: 'Archive as version',
  conflictBackupHint: 'The other version is automatically archived safely under Versions.',
  conflictResolvedSaved: (versionRel?: string): string =>
    versionRel
      ? `Conflict resolved. Safety copy saved to ${versionRel}.`
      : 'Conflict resolved.',
};

export type AppMessages = typeof app;
