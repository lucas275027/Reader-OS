import { createReaderCenterSuspendState } from "./readerCenterSuspend";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("Reader Center suspension snapshot", () => {
  it("persists the final rendition position before acknowledging suspension", () => {
    const position = {
      percentage: "42.5",
      chapterDocIndex: "7",
      cfi: "epubcfi(/6/14)",
    };
    const getPosition = jest.fn(() => position);
    const setObjectConfig = jest.fn();

    const state = createReaderCenterSuspendState({
      requestId: "suspend-1",
      bookKey: "book-1",
      route: "#/epub/book-1?title=Book&file=book-1",
      rendition: { getPosition },
      config: { setObjectConfig },
    });

    expect(getPosition).toHaveBeenCalledTimes(1);
    expect(setObjectConfig).toHaveBeenCalledWith(
      "book-1",
      position,
      "recordLocation"
    );
    expect(state).toEqual({
      type: "reader-center:suspend-state",
      requestId: "suspend-1",
      bookKey: "book-1",
      route: "#/epub/book-1?title=Book&file=book-1",
      position,
    });
  });
});
