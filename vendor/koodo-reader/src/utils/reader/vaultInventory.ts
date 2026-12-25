export interface VaultEntry {
  path: string;
  name: string;
  size: number;
  md5: string;
}
interface StoredBook {
  key: string;
  md5?: string;
  format?: string;
}
export const MISSING_BOOKS_KEY = "readerCenterMissingBooks";
export const SHOW_MISSING_KEY = "readerCenterShowMissingBooks";
const formats = new Set(
  "EPUB PDF MOBI AZW AZW3 FB2 CBZ CBR CBT CB7 TXT MD DOCX HTML HTM XHTML XML MHTML".split(
    " "
  )
);
function validVaultBookPath(path: string): boolean {
  const parts = path.split('/');
  return parts.length >= 3 && !/[:\\\u0000-\u001f]/.test(path) &&
    parts.every(part => !!part && !part.startsWith('.') && part !== '~') &&
    (parts[parts.length - 2] === 'Books' || parts[parts.length - 2] === 'book' ||
      parts.some((part, index) => index > 0 && index < parts.length - 1 && (part === 'Books' || part === 'book')));
}
function validate(entries: VaultEntry[]) {
  if (
    !Array.isArray(entries) ||
    entries.some(
      (e) =>
        !e ||
        typeof e.path !== "string" ||
        !validVaultBookPath(e.path) ||
        e.path.split(/[\\/]/).some((p) => p === ".." || p === ".") ||
        !/^[a-f0-9]{32}$/.test(e.md5) ||
        !Number.isFinite(e.size) ||
        e.size < 0
    )
  )
    throw new Error("Invalid vault inventory");
}
export function planVaultImports(
  books: StoredBook[],
  entries: VaultEntry[],
  excludedHashes: string[] = []
): string[] {
  validate(entries);
  const known = new Set([...books.map((b) => b.md5),...excludedHashes]);
  return Array.from(
    new Set(entries.filter((e) => !known.has(e.md5)).map((e) => e.md5))
  );
}
export function reconcileVaultInventory(
  books: StoredBook[],
  entries: VaultEntry[],
  excludedHashes: string[] = []
): string[] {
  if (planVaultImports(books, entries, excludedHashes).length)
    throw new Error("Vault import incomplete; previous inventory retained");
  const present = new Set(entries.map((e) => e.md5));
  // Legacy local imports had no path provenance. Keep their records and bytes,
  // and classify unmatched local-format hashes as missing, never as deleted.
  return books
    .filter(
      (b) =>
        formats.has(b.format || "") &&
        /^[a-f0-9]{32}$/.test(b.md5 || "") &&
        !present.has(b.md5!)
    )
    .map((b) => b.key);
}
export function filterVaultBooks<T extends { key: string }>(
  books: T[],
  missing: string[],
  showMissing: boolean
): T[] {
  return showMissing ? books : books.filter((b) => !missing.includes(b.key));
}
export function readMissingBooks(config: {
  getItem(key: string): string | null;
}): string[] {
  try {
    const value = JSON.parse(config.getItem(MISSING_BOOKS_KEY) || "[]");
    return Array.isArray(value)
      ? value.filter((x) => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}
