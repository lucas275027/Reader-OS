export interface DisplayedPageProgress {
  currentPage: number;
  totalPage: number;
  percentage: string;
  isReady: boolean;
}

export async function getReaderPageProgress(
  rendition: any,
  usesNativePages: boolean,
): Promise<DisplayedPageProgress | null> {
  if (usesNativePages) {
    const progress = await rendition.getProgress();
    return progress
      ? { ...progress, isReady: true }
      : null;
  }
  if (typeof rendition.getBookProgress !== "function") {
    const progress = await rendition.getProgress();
    return progress
      ? {
          currentPage: 0,
          totalPage: 0,
          percentage: progress.percentage || "0",
          isReady: false,
        }
      : null;
  }
  return rendition.getBookProgress();
}

export async function jumpToReaderPage(
  rendition: any,
  targetPage: number,
  usesNativePages: boolean,
): Promise<void> {
  if (usesNativePages) {
    await rendition.goToPage(targetPage);
    return;
  }
  await rendition.goToBookPage(targetPage);
}
