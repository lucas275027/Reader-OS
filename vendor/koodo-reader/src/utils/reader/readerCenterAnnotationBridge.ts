import {captureAnnotation} from './readerStateSync';
interface UpstreamNote {
  key?: unknown;
  bookKey?: unknown;
  date?: unknown;
  chapter?: unknown;
  chapterIndex?: unknown;
  text?: unknown;
  notes?: unknown;
  percentage?: unknown;
  color?: unknown;
  tag?: unknown;
  cfi?: unknown;
  range?: unknown;
}

interface UpstreamBook {
  md5?: unknown;
  key?: unknown;
  name?: unknown;
  author?: unknown;
  publisher?: unknown;
  description?: unknown;
  format?: unknown;
}

function text(value: unknown, maximumLength: number): string {
  return (typeof value === "string" ? value : String(value ?? "")).slice(
    0,
    maximumLength
  );
}

function timestampFromNoteDate(value: unknown): number | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const date = value as Record<string, unknown>;
  if (
    !Number.isInteger(date.year) ||
    !Number.isInteger(date.month) ||
    !Number.isInteger(date.day)
  ) {
    return null;
  }
  const year = Number(date.year);
  const month = Number(date.month);
  const day = Number(date.day);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  const timestamp = parsed.getTime();
  return Number.isSafeInteger(timestamp) && timestamp >= 0 ? timestamp : null;
}

function createdAtFromNote(note: UpstreamNote, now: number): number {
  const numericKey = Number(note.key);
  if (Number.isSafeInteger(numericKey) && numericKey >= 0) {
    return numericKey;
  }
  return timestampFromNoteDate(note.date) ?? now;
}

export function toReaderCenterAnnotation(
  note: UpstreamNote,
  book: UpstreamBook,
  now: number = Date.now()
) {
  return {
    id: text(note.key, 200),
    bookKey: text(note.bookKey || book.key, 300),
    bookTitle: text(book.name || "未命名书籍", 300),
    bookAuthor: text(book.author, 300),
    bookPublisher: text(book.publisher, 300),
    bookDescription: text(book.description, 5_000),
    bookFormat: text(book.format, 300),
    chapter: text(note.chapter, 1_000),
    chapterIndex:
      Number.isInteger(note.chapterIndex) && Number(note.chapterIndex) >= 0
        ? Math.min(Number(note.chapterIndex), 1_000_000)
        : 0,
    quote: text(note.text, 20_000),
    note: text(note.notes, 50_000),
    percentage: text(note.percentage, 100),
    color: text(note.color, 100),
    tags: (Array.isArray(note.tag) ? note.tag : [])
      .slice(0, 50)
      .map((tag) => text(tag, 100)),
    cfi: text(note.cfi, 20_000),
    range: text(note.range, 20_000),
    createdAt: createdAtFromNote(note, now),
    updatedAt: now,
  };
}

export function postAnnotationUpsert(
  note: UpstreamNote,
  book: UpstreamBook
): void {
  captureAnnotation(note,false,book);
  const annotation = toReaderCenterAnnotation(note, book);
  if (!annotation.id || !annotation.bookKey || !annotation.bookTitle) return;
  window.parent.postMessage(
    { type: "reader-center:annotation-upsert", annotation },
    "*"
  );
}

export function postAnnotationDelete(
  note: UpstreamNote,
  book: UpstreamBook
): void {
  captureAnnotation(note,true,book);
  const id = text(note.key, 200);
  const bookKey = text(note.bookKey || book.key, 300);
  const bookTitle = text(book.name || "未命名书籍", 300);
  if (!id || !bookKey || !bookTitle) return;
  window.parent.postMessage(
    {
      type: "reader-center:annotation-delete",
      id,
      bookKey,
      bookTitle,
    },
    "*"
  );
}

export function postExistingBookAnnotations(
  notes: UpstreamNote[],
  book: UpstreamBook
): void {
  const bookKey = text(book.key, 300);
  notes
    .filter(
      (note) =>
        text(note.bookKey, 300) === bookKey &&
        text(note.color, 100) !== "annotation"
    )
    .forEach((note) => postAnnotationUpsert(note, book));
}
