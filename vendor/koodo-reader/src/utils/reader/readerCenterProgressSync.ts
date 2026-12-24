export interface ReaderCenterProgressSyncOptions {
  rendition: any;
  currentBook: any;
  config: {
    setObjectConfig: (key: string, value: any, field: string) => void;
  };
  handleFetchPercentage: (book: any) => void;
}

export const syncReaderCenterProgress = ({
  rendition,
  currentBook,
  config,
  handleFetchPercentage,
}: ReaderCenterProgressSyncOptions): void => {
  if (!rendition || !currentBook?.key || typeof rendition.getPosition !== "function") {
    return;
  }
  const position = rendition.getPosition();
  if (!position) return;
  config.setObjectConfig(currentBook.key, position, "recordLocation");
  handleFetchPercentage(currentBook);
};
