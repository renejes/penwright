/** Unified History view inside the Project tab — Versions + Auto-backups + AI changes in one place. */
export const history = {
  tabVersions: 'Versions',
  tabAutoAi: 'Auto & AI',
  openButton: 'History & Restore',
  openButtonAria: 'Open history and restore',
  title: 'History & Restore',
  intro: 'Manual chapter versions, automatic backups, and AI edits in one place.',

  versionsTitle: 'Versions',
  versionsDesc: 'Named chapter copies you can read, edit, or swap back as the main chapter.',
  versionsEmpty: 'No saved versions yet.',

  backupsTitle: 'Auto-backups',
  backupsDesc: 'Automatic multi-file snapshots — restoring saves your current state first.',
  backupsEmpty: 'No auto-backups yet.',
  restore: 'Restore',

  aiTitle: 'AI changes',
  aiDesc: 'Undo recent AI edits across the whole project, one at a time.',
  aiEntryTitle: 'AI edit',
  aiEmpty: 'No AI edits to undo in this project.',
  aiNoFile: 'Open a file to see its AI edits.',
  aiUndoLast: 'Undo last',
  aiUndoFailed: 'The last AI edit could not be restored.',
};
export type HistoryMessages = typeof history;
