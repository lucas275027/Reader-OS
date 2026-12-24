import type { WeReadBook } from "./WeReadModels";

export interface LocalBookDescriptor {
  bookKey: string;
  title: string;
  author: string;
  format: string;
}

export type WeReadBookMatch =
  | { status: "matched"; bookId: string }
  | { status: "ambiguous"; candidateBookIds: string[] }
  | { status: "unmatched" };

function normalizeMetadata(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("zh-CN")
    .replace(/[\p{P}\p{S}\s]+/gu, "");
}

export function matchWeReadBook(
  local: LocalBookDescriptor,
  remoteBooks: WeReadBook[],
): WeReadBookMatch {
  const title = normalizeMetadata(local.title);
  const author = normalizeMetadata(local.author);
  if (!title || !author) return { status: "unmatched" };

  const candidates = remoteBooks.filter(
    (book) =>
      normalizeMetadata(book.title) === title &&
      normalizeMetadata(book.author) === author &&
      typeof book.bookId === "string" &&
      book.bookId.length > 0,
  );
  if (candidates.length === 1) {
    return { status: "matched", bookId: candidates[0]!.bookId };
  }
  if (candidates.length > 1) {
    return {
      status: "ambiguous",
      candidateBookIds: candidates.map((book) => book.bookId),
    };
  }
  return { status: "unmatched" };
}
