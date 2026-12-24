export interface ReaderPageProgress {
  currentPage: number;
  totalPage: number;
}

export function getPageLabels(
  pageInfo: ReaderPageProgress,
  isSingle: boolean,
  hasSyntheticTailPage: boolean,
  printedPageLabel?: string,
): { prevPage: number; nextPage: number } {
  if (printedPageLabel && /^\d{1,4}$/.test(printedPageLabel)) {
    return { prevPage: Number(printedPageLabel), nextPage: 0 };
  }
  const currentPage = Math.max(1, Math.floor(pageInfo.currentPage || 1));
  if (isSingle) {
    return { prevPage: currentPage, nextPage: 0 };
  }
  const prevPage = currentPage * 2 - 1;
  const nextPage = currentPage * 2;
  const finalSpread = currentPage >= Math.ceil(pageInfo.totalPage / 2);
  return {
    prevPage,
    nextPage: hasSyntheticTailPage && finalSpread ? 0 : nextPage,
  };
}

export function getBookPageLabels(
  pageInfo: ReaderPageProgress,
  isSingle: boolean,
): { prevPage: number; nextPage: number } {
  const currentPage = Math.max(1, Math.floor(pageInfo.currentPage || 1));
  if (isSingle) return { prevPage: currentPage, nextPage: 0 };
  const nextPage = currentPage + 1;
  return {
    prevPage: currentPage,
    nextPage: nextPage > pageInfo.totalPage ? 0 : nextPage,
  };
}
