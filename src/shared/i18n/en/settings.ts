/** Settings dialog + the global interface-language selector. */
export const settings = {
  title: 'Settings',
  appGroup: 'App',
  documentGroup: 'Document',
  intro:
    'Fonts, colors, and page layout live directly in <strong>style.typ</strong> and the <strong>Look</strong> control in the status bar. App preferences and document defaults stay here.',
  interfaceSection: 'Interface',
  interfaceLanguage: 'App language',
  interfaceLanguageHint: 'Language of the Penwright interface. Applies immediately.',
  languageSection: 'Language',
  documentLanguage: 'Document language',
  bibliographySection: 'Bibliography',
  citationStyle: 'Citation style',
  previewSection: 'Preview',
  previewModeLabel: 'Update the PDF preview',
  previewModeAuto: 'Automatically while typing',
  previewModeManual: 'Only when I click Refresh',
  previewModeHint: 'Manual is lighter on long documents — saving still happens automatically; only the preview waits for the ↻ button.',
  backupSection: 'Auto-Backup & AI History',
};

export type SettingsMessages = typeof settings;
