export const DEFAULT_READER_DATA_FOLDER = 'Reader Center';

/** All data paths are relative to the current Obsidian vault. */
export function normalizeReaderDataFolder(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('请输入笔记库内的相对文件夹路径');
  const path = value.trim().replace(/\\/g, '/').replace(/\/+$/, '');
  const parts = path.split('/');
  if (path.startsWith('/') || path.startsWith('~') || /[:*?"<>|\u0000-\u001f]/.test(path) ||
      parts.some(part => !part || part === '.' || part === '..' || part.startsWith('.') || part.trim() !== part)) {
    throw new Error('请使用笔记库内的相对路径，例如 30 Resources/Reader Center');
  }
  return path;
}
export function folderAncestors(path: string): string[] {
  return path.split('/').map((_, index, parts) => parts.slice(0, index + 1).join('/'));
}
export function readerDataPaths(root = DEFAULT_READER_DATA_FOLDER) {
  root = normalizeReaderDataFolder(root);
  return { root, books: `${root}/Books`, bookAliases: [`${root}/Books`, `${root}/book`],
    annotations: `${root}/Annotations`, metadata: `${root}/Book Metadata`,
    cards: `${root}/Knowledge Cards`, state: `${root}/Sync/Reader State`,
    weReadLinks: `${root}/Sync/WeRead Links`, sync: `${root}/Sync` };
}
