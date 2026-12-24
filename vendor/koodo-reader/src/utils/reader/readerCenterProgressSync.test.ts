import { syncReaderCenterProgress } from "./readerCenterProgressSync";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("Reader Center persistent progress sync", () => {
  it("persists the rendition position and refreshes the Redux percentage", () => {
    const position = { chapterTitle: "第五章", percentage: "0.42" };
    const rendition = { getPosition: jest.fn(() => position) };
    const currentBook = { key: "book-1" } as any;
    const config = { setObjectConfig: jest.fn() };
    const handleFetchPercentage = jest.fn();

    syncReaderCenterProgress({ rendition, currentBook, config, handleFetchPercentage });

    expect(config.setObjectConfig).toHaveBeenCalledWith(
      "book-1",
      position,
      "recordLocation"
    );
    expect(handleFetchPercentage).toHaveBeenCalledWith(currentBook);
  });

  it("does nothing when the rendition is not ready", () => {
    const handleFetchPercentage = jest.fn();
    syncReaderCenterProgress({
      rendition: null,
      currentBook: { key: "book-1" } as any,
      config: { setObjectConfig: jest.fn() },
      handleFetchPercentage,
    });
    expect(handleFetchPercentage).not.toHaveBeenCalled();
  });
});
