export interface BookPageMap {
  chapterPages: number[];
  chapterOffsets: number[];
  chapterPageAnchors: number[][];
  totalPage: number;
}

export interface PageProgress {
  currentPage: number;
  totalPage: number;
}

function nonNegativeInteger(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function createBookPageMap(
  chapterPages: number[],
  chapterPageAnchors: number[][] = [],
): BookPageMap {
  const normalizedPages = chapterPages.map(nonNegativeInteger);
  const chapterOffsets: number[] = [];
  let totalPage = 0;
  for (const pageCount of normalizedPages) {
    chapterOffsets.push(totalPage);
    totalPage += pageCount;
  }
  const normalizedAnchors = normalizedPages.map((pageCount, chapterIndex) => {
    const source = chapterPageAnchors[chapterIndex] || [];
    if (pageCount === 0 || source.length === 0) return [];
    let lastAnchor = 0;
    return Array.from({ length: pageCount }, (_, pageIndex) => {
      const value = source[pageIndex];
      if (Number.isFinite(value)) {
        lastAnchor = nonNegativeInteger(value);
      }
      return lastAnchor;
    });
  });
  return {
    chapterPages: normalizedPages,
    chapterOffsets,
    chapterPageAnchors: normalizedAnchors,
    totalPage,
  };
}

export function toBookPageProgress(
  map: BookPageMap,
  chapterIndex: number,
  chapterPhysicalPage: number,
): PageProgress {
  if (map.totalPage === 0) return { currentPage: 0, totalPage: 0 };
  const safeChapterIndex = Math.min(
    Math.max(0, Math.floor(chapterIndex || 0)),
    Math.max(0, map.chapterPages.length - 1),
  );
  const pageCount = map.chapterPages[safeChapterIndex] || 0;
  const page = Math.min(
    Math.max(1, Math.floor(chapterPhysicalPage || 1)),
    Math.max(1, pageCount),
  );
  return {
    currentPage: Math.min(
      map.totalPage,
      (map.chapterOffsets[safeChapterIndex] || 0) + page,
    ),
    totalPage: map.totalPage,
  };
}

export function locateBookPage(
  map: BookPageMap,
  targetPage: number,
): { chapterIndex: number; chapterPage: number } {
  if (map.totalPage === 0) return { chapterIndex: 0, chapterPage: 0 };
  const page = Math.min(
    map.totalPage,
    Math.max(1, Math.floor(targetPage || 1)),
  );
  for (
    let chapterIndex = 0;
    chapterIndex < map.chapterPages.length;
    chapterIndex += 1
  ) {
    const pageCount = map.chapterPages[chapterIndex];
    const offset = map.chapterOffsets[chapterIndex];
    if (pageCount > 0 && page <= offset + pageCount) {
      return { chapterIndex, chapterPage: page - offset };
    }
  }
  return { chapterIndex: 0, chapterPage: 0 };
}

export function logicalPageForBlockIndex(
  map: BookPageMap,
  chapterIndex: number,
  blockIndex: number,
): number {
  if (map.totalPage === 0) return 0;
  const safeChapterIndex = Math.min(
    Math.max(0, Math.floor(chapterIndex || 0)),
    Math.max(0, map.chapterPages.length - 1),
  );
  const pageCount = map.chapterPages[safeChapterIndex] || 0;
  const anchors = map.chapterPageAnchors[safeChapterIndex] || [];
  if (pageCount === 0 || anchors.length === 0 || !Number.isFinite(blockIndex)) {
    return 0;
  }

  const target = nonNegativeInteger(blockIndex);
  let low = 0;
  let high = Math.min(pageCount, anchors.length) - 1;
  let pageIndex = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (anchors[mid] <= target) {
      pageIndex = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  // A long block can span multiple logical pages, which produces duplicate
  // page-start anchors. A recorded block index identifies the block's start,
  // so keep it on the first logical page occupied by that block rather than
  // jumping to the last duplicate anchor.
  while (pageIndex > 0 && anchors[pageIndex - 1] === anchors[pageIndex]) {
    pageIndex -= 1;
  }
  return Math.min(
    map.totalPage,
    (map.chapterOffsets[safeChapterIndex] || 0) + pageIndex + 1,
  );
}

export function blockIndexForBookPage(
  map: BookPageMap,
  targetPage: number,
): { chapterIndex: number; chapterPage: number; blockIndex: number } {
  const location = locateBookPage(map, targetPage);
  const anchors = map.chapterPageAnchors[location.chapterIndex] || [];
  return {
    ...location,
    blockIndex: nonNegativeInteger(anchors[location.chapterPage - 1] || 0),
  };
}

export function normalizeChapterProgress(
  progress: PageProgress,
  readerMode: string,
): PageProgress {
  const totalPage = nonNegativeInteger(progress.totalPage);
  if (totalPage === 0) return { currentPage: 0, totalPage: 0 };
  const localPage = Math.max(1, Math.floor(progress.currentPage || 1));
  const currentPage =
    readerMode === "double" ? (localPage - 1) * 2 + 1 : localPage;
  return { currentPage: Math.min(currentPage, totalPage), totalPage };
}
