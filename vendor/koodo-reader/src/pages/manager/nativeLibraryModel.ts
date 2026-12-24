import type Book from "../../models/Book";
import { readingProgress } from "./bookshelfV42/recentReadingModel";
export type NativeLibrarySection = "home" | "library" | "recent" | "favorite";
export type ReadingFilter = "all" | "reading" | "finished";
export function selectNativeBooks(books: Book[], query: string, filter: ReadingFilter, section: NativeLibrarySection, locations: Record<string, any>, recent: string[], favorites: string[], pinned: string[] = []): Book[] {
  const search = query.trim().replace(/^#/, "").toLocaleLowerCase();
  const result = books.filter(book => {
    if (search && ![book.name, book.author, book.primaryCategory || "未分类", ...(book.tags || [])].join(" ").toLocaleLowerCase().includes(search)) return false;
    const progress = nativeReadingFraction(locations[book.key]?.percentage);
    if (filter === "reading" && !(progress !== null && progress > 0 && progress < 1)) return false;
    if (filter === "finished" && progress !== 1) return false;
    return section === "favorite" ? favorites.includes(book.key) : section !== "recent" || recent.includes(book.key);
  });
  return section === "recent" ? result.sort((a,b) => recent.indexOf(a.key) - recent.indexOf(b.key)) : [...result.filter(book => pinned.includes(book.key)), ...result.filter(book => !pinned.includes(book.key))];
}
export function resolveNativeBooks(order: {key:string}[], records: Book[]): Book[] {
  const byKey = new Map(records.map(book => [book.key,book]));
  return order.map(item => byKey.get(item.key)).filter((book):book is Book => Boolean(book && typeof book.name === "string"));
}

export function toggleNativeSelection(selected: string[], key: string): string[] {
  return selected.includes(key) ? selected.filter(value=>value!==key) : [...selected,key];
}

export function nativeReadingFraction(value: unknown): number | null {
  return readingProgress(value) === null ? null : Number(value);
}

export function selectRecentAdditions(books: Book[]): Book[] {
  // Imported Kookit records use a millisecond timestamp as their key.
  return books.filter(book => /^\d{13}$/.test(book.key))
    .sort((a, b) => Number(b.key) - Number(a.key));
}
