import {
  getReaderPageProgress,
  jumpToReaderPage,
} from "./bookPageProgress";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("Reader Center page progress boundary", () => {
  it("uses full-book progress for a flowable EPUB", async () => {
    const rendition = {
      getProgress: jest.fn(() => ({ currentPage: 2, totalPage: 3 })),
      getBookProgress: jest.fn(() =>
        Promise.resolve({
          currentPage: 12,
          totalPage: 20,
          percentage: "0.6",
          isReady: true,
        }),
      ),
    };

    await expect(getReaderPageProgress(rendition, false)).resolves.toEqual({
      currentPage: 12,
      totalPage: 20,
      percentage: "0.6",
      isReady: true,
    });
  });

  it("keeps PDF progress on its native page model", async () => {
    const rendition = {
      getProgress: jest.fn(() => ({
        currentPage: 7,
        totalPage: 99,
        percentage: "0.07",
      })),
    };

    await expect(getReaderPageProgress(rendition, true)).resolves.toEqual({
      currentPage: 7,
      totalPage: 99,
      percentage: "0.07",
      isReady: true,
    });
  });

  it("jumps through the same page model used by the display", async () => {
    const rendition = {
      goToPage: jest.fn(() => Promise.resolve()),
      goToBookPage: jest.fn(() => Promise.resolve()),
    };

    await jumpToReaderPage(rendition, 12, false);
    await jumpToReaderPage(rendition, 7, true);

    expect(rendition.goToBookPage).toHaveBeenCalledWith(12);
    expect(rendition.goToPage).toHaveBeenCalledWith(7);
  });
});
