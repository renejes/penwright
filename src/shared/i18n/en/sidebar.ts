/** File-explorer sidebar — tooltips, empty states, new-folder input. */
export const sidebar = {
  goUp: 'Go up',
  goUpAria: 'Navigate to parent folder',
  newFolder: 'New folder',
  addAsset: 'Add asset',
  newFile: 'New file',
  newFileTypst: 'Typst',
  newFileMarkdown: 'Markdown',
  newFileNamePlaceholder: 'File name',
  createFileFailed: 'Could not create the file.',
  folderNamePlaceholder: 'Folder name',
  createFolderFailed: 'Could not create folder.',
  emptyProject: 'Empty project folder',
  emptyHint: 'Create a folder or add an asset to get started.',
  explorerAria: 'File explorer',
  filesAria: 'Project files',
};

export type SidebarMessages = typeof sidebar;
