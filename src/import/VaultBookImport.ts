import { DEFAULT_READER_DATA_FOLDER, readerDataPaths, folderAncestors } from '../storage/ReaderDataPaths';
export const BOOKS_FOLDER = "Reader Center/Books";
export const BOOKS_FOLDER_ALIASES = [BOOKS_FOLDER, "Reader Center/book"];

export function isVaultBooksPath(path: string, root = DEFAULT_READER_DATA_FOLDER): boolean {
  return readerDataPaths(root).bookAliases.some(folder => path === folder || path.startsWith(`${folder}/`));
}

export const MAX_VAULT_IMPORT_BYTES = 128 * 1024 * 1024;

const SUPPORTED_BOOK_EXTENSIONS = new Set([
  "epub",
  "pdf",
  "txt",
  "mobi",
  "azw3",
  "azw",
  "htm",
  "html",
  "xml",
  "xhtml",
  "mhtml",
  "docx",
  "md",
  "fb2",
  "cbz",
  "cbt",
  "cbr",
  "cb7",
]);

export interface VaultImportCandidate {
  name: string;
  size: number;
}

export function isSupportedVaultBook(path: string): boolean {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return SUPPORTED_BOOK_EXTENSIONS.has(extension);
}

export function isBookInBooksFolder(path: string, root = DEFAULT_READER_DATA_FOLDER): boolean {
  return isVaultBooksPath(path, root) && isSupportedVaultBook(path);
}

export function getVaultImportBudgetError(
  files: VaultImportCandidate[],
): string | null {
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes <= MAX_VAULT_IMPORT_BYTES) {
    return null;
  }
  return "为避免内存峰值，一次最多同步 128 MB 的图书";
}

export function partitionVaultBookBatches<T extends VaultImportCandidate>(
  files: T[],
): T[][] {
  const batches: T[][] = [];
  let current: T[] = [];
  let currentBytes = 0;
  for (const file of files) {
    const error = getVaultImportBudgetError([file]);
    if (error) throw new Error(error);
    if (current.length > 0 && currentBytes + file.size > MAX_VAULT_IMPORT_BYTES) {
      batches.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(file);
    currentBytes += file.size;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}
