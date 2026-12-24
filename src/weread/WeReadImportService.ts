import {WeReadUpgradeRequiredError} from './WeReadOfficialClient';
import type { ReaderCenterAnnotation } from "../runtime/ReaderCenterProtocol";
import type { VaultAnnotationStore } from "../annotations/VaultAnnotationStore";
import type {
  WeReadBookmark,
  WeReadBookmarkListResponse,
  WeReadNotebookEntry,
  WeReadReview,
  WeReadReviewEntry,
} from "./WeReadModels";
import type { WeReadSyncLedger } from "./WeReadSyncLedger";

export interface WeReadImportClient {
  getAllNotebooks(): Promise<WeReadNotebookEntry[]>;
  getBookmarks(bookId: string): Promise<WeReadBookmarkListResponse>;
  getAllReviews(bookId: string): Promise<WeReadReviewEntry[]>;
}

export interface WeReadImportResult {
  books: number;
  annotations: number;
  failedBooks: number;
}

function timestamp(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return Date.now();
  return Math.round(parsed < 10_000_000_000 ? parsed * 1_000 : parsed);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function reviewMatchesBookmark(
  review: WeReadReview,
  bookmark: WeReadBookmark,
): boolean {
  if(review.chapterUid!==undefined && review.chapterUid!==bookmark.chapterUid)return false;
  const range = text(review.range);
  const bookmarkRange=text(bookmark.range);
  if(range&&bookmarkRange)return range===bookmarkRange;
  const abstract = text(review.abstract);
  return !!abstract && abstract === text(bookmark.markText);
}

function remoteBookKey(bookId: string): string {
  return `weread-${bookId}`;
}

function baseAnnotation(
  notebook: WeReadNotebookEntry,
  id: string,
): Pick<
  ReaderCenterAnnotation,
  | "id"
  | "bookKey"
  | "bookTitle"
  | "bookAuthor"
  | "bookPublisher"
  | "bookDescription"
  | "bookFormat"
  | "percentage"
  | "color"
  | "tags"
  | "cfi"
  | "source"
  | "sourceUrl"
> {
  return {
    id: `weread-${id}`,
    bookKey: remoteBookKey(notebook.bookId),
    bookTitle: text(notebook.book.title) || "未命名微信读书",
    bookAuthor: text(notebook.book.author),
    bookPublisher: "",
    bookDescription: "",
    bookFormat: "微信读书",
    percentage: String(notebook.readingProgress ?? 0),
    color: "",
    tags: ["微信读书"],
    cfi: "",
    source: "weread",
    sourceUrl: text(notebook.book.deepLink),
  };
}

export function mapBookAnnotations(
  notebook: WeReadNotebookEntry,
  bookmarks: WeReadBookmarkListResponse,
  reviewEntries: WeReadReviewEntry[],
): Array<{ remoteId: string; annotation: ReaderCenterAnnotation }> {
  const chapters = new Map(
    (bookmarks.chapters ?? []).map((chapter) => [chapter.chapterUid, chapter]),
  );
  const reviews = reviewEntries
    .map((entry) => entry.review)
    .filter((review): review is WeReadReview => !!review);
  const usedReviews = new Set<string>();
  const mapped = (bookmarks.updated ?? []).map((bookmark) => {
    const matching = reviews.filter((review) => {
      if(!reviewMatchesBookmark(review,bookmark))return false;
      if((review.chapterUid===undefined || !text(review.range) || !text(bookmark.range)) && (bookmarks.updated??[]).filter(candidate=>reviewMatchesBookmark(review,candidate)).length!==1)return false;
      return true;
    });
    matching.forEach((review) => usedReviews.add(review.reviewId));
    const chapter = chapters.get(bookmark.chapterUid);
    const createdAt = timestamp(bookmark.createTime);
    const remoteId = bookmark.bookmarkId;
    return {
      remoteId,
      annotation: {
        ...baseAnnotation(notebook, remoteId),
        chapter: chapter?.title ?? "未命名章节",
        chapterIndex: chapter?.chapterIdx ?? 0,
        quote: text(bookmark.markText),
        note: matching.map((review) => text(review.content)).filter(Boolean).join("\n\n"),
        range: text(bookmark.range),
        createdAt,
        updatedAt: Math.max(
          createdAt,
          ...matching.map((review) => timestamp(review.createTime)),
        ),
      },
    };
  });

  for (const review of reviews) {
    if (!review.reviewId || usedReviews.has(review.reviewId)) continue;
    const createdAt = timestamp(review.createTime);
    mapped.push({
      remoteId: review.reviewId,
      annotation: {
        ...baseAnnotation(notebook, review.reviewId),
        chapter: text(review.chapterName) || "全书想法",
        chapterIndex:
          Number.isInteger(review.chapterIdx) && Number(review.chapterIdx) >= 0
            ? Number(review.chapterIdx)
            : 0,
        quote: text(review.abstract),
        note: text(review.content),
        range: text(review.range),
        createdAt,
        updatedAt: createdAt,
      },
    });
  }
  return mapped;
}

export class WeReadImportService {
  constructor(
    private readonly client: WeReadImportClient,
    private readonly annotations: Pick<VaultAnnotationStore, "upsert">,
    private readonly ledger: WeReadSyncLedger,
  ) {}

  async syncAllNotebooks(): Promise<WeReadImportResult> {
    const notebooks = await this.client.getAllNotebooks();
    let annotations = 0;
    let failedBooks = 0;
    for (const notebook of notebooks) {
      try {
        const [bookmarks, reviews] = await Promise.all([
          this.client.getBookmarks(notebook.bookId),
          this.client.getAllReviews(notebook.bookId),
        ]);
        for (const item of mapBookAnnotations(notebook, bookmarks, reviews)) {
          await this.annotations.upsert(item.annotation);
          this.ledger.upsertAnnotation(item.remoteId, {
            localAnnotationId: item.annotation.id,
            localBookKey: item.annotation.bookKey,
            remoteUpdatedAt: item.annotation.updatedAt,
          });
          annotations += 1;
        }
      } catch (error) {
        if(error instanceof WeReadUpgradeRequiredError)throw error;
        failedBooks += 1;
      }
    }
    return { books: notebooks.length, annotations, failedBooks };
  }
}
