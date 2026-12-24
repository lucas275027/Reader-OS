export interface WeReadBook {
  bookId: string;
  title: string;
  author: string;
  cover?: string;
  category?: string;
  readUpdateTime?: number;
  finishReading?: number;
  updateTime?: number;
  isTop?: number;
  secret?: number;
  deepLink?: string;
  [key: string]: unknown;
}

export interface WeReadNotebookEntry {
  bookId: string;
  book: WeReadBook;
  reviewCount: number;
  noteCount: number;
  bookmarkCount: number;
  readingProgress?: number;
  markedStatus?: number;
  sort: number;
  [key: string]: unknown;
}

export interface WeReadNotebookPage {
  totalBookCount?: number;
  totalNoteCount?: number;
  hasMore?: number;
  books: WeReadNotebookEntry[];
  [key: string]: unknown;
}

export interface WeReadShelfResponse {
  books: WeReadBook[];
  albums: unknown[];
  mp?: unknown;
  [key: string]: unknown;
}

export interface WeReadChapter {
  chapterUid: number;
  chapterIdx: number;
  title: string;
  [key: string]: unknown;
}

export interface WeReadBookmark {
  bookmarkId: string;
  bookId: string;
  chapterUid: number;
  markText: string;
  createTime: number;
  type: number;
  range: string;
  colorStyle?: number;
  [key: string]: unknown;
}

export interface WeReadBookmarkListResponse {
  updated: WeReadBookmark[];
  chapters: WeReadChapter[];
  book: WeReadBook;
  [key: string]: unknown;
}

export interface WeReadReviewPage {
  reviews: WeReadReviewEntry[];
  totalCount?: number;
  hasMore?: number;
  synckey?: number;
  [key: string]: unknown;
}

export interface WeReadReview {
  reviewId: string;
  content?: string;
  abstract?: string;
  range?: string;
  chapterUid?: number;
  chapterIdx?: number;
  createTime?: number;
  chapterName?: string;
  [key: string]: unknown;
}

export interface WeReadReviewEntry {
  review: WeReadReview;
  [key: string]: unknown;
}
