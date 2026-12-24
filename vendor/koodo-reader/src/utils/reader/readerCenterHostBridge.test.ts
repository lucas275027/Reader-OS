import { handleReaderCenterHostMessage } from "./readerCenterHostBridge";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("Reader Center host bridge", () => {
  it("restores the stored location and opens the annotation's book", async () => {
    const source = {} as MessageEventSource;
    const setObjectConfig = jest.fn();
    const navigate = jest.fn();
    const database = {
      getRecord: jest.fn((key: string, table: string) =>
        Promise.resolve(
          table === "books"
            ? { key, name: "真实书名", format: "EPUB" }
            : {
                key,
                bookKey: "book-1",
                cfi: '{"percentage":12,"chapterDocIndex":2}',
              }
        )
      ),
    };

    await handleReaderCenterHostMessage(
      {
        source,
        data: {
          type: "reader-center:open-annotation",
          bookKey: "book-1",
          annotationId: "note-1",
        },
      } as MessageEvent,
      { database, config: { setObjectConfig }, parentWindow: source, navigate }
    );

    expect(setObjectConfig).toHaveBeenCalledWith(
      "book-1",
      { percentage: 12, chapterDocIndex: 2 },
      "recordLocation"
    );
    expect(navigate).toHaveBeenCalledWith(
      "/epub/book-1?title=%E7%9C%9F%E5%AE%9E%E4%B9%A6%E5%90%8D&file=book-1"
    );
  });

  it("ignores messages from any non-parent source", async () => {
    const database = { getRecord: jest.fn() };

    await handleReaderCenterHostMessage(
      {
        source: {},
        data: {
          type: "reader-center:open-annotation",
          bookKey: "book-1",
          annotationId: "note-1",
        },
      } as MessageEvent,
      {
        database,
        config: { setObjectConfig: jest.fn() },
        parentWindow: {} as MessageEventSource,
        navigate: jest.fn(),
      }
    );

    expect(database.getRecord).not.toHaveBeenCalled();
  });

  it("opens the contents tab for the trusted parent shortcut", async () => {
    const source = {} as MessageEventSource;
    const dispatchEvent = jest.spyOn(window, "dispatchEvent");

    await handleReaderCenterHostMessage(
      {
        source,
        data: { type: "reader-center:toggle-contents" },
      } as MessageEvent,
      {
        database: { getRecord: jest.fn() },
        config: { setObjectConfig: jest.fn() },
        parentWindow: source,
        navigate: jest.fn(),
      },
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "koodo-nav-tab-toggle",
        detail: { tab: "contents" },
      }),
    );
    dispatchEvent.mockRestore();
  });

  it("forwards a trusted suspension request to the active reader", async () => {
    const source = {} as MessageEventSource;
    const dispatchEvent = jest.spyOn(window, "dispatchEvent");

    await handleReaderCenterHostMessage(
      {
        source,
        data: {
          type: "reader-center:prepare-suspend",
          requestId: "suspend-1",
        },
      } as MessageEvent,
      {
        database: { getRecord: jest.fn() },
        config: { setObjectConfig: jest.fn() },
        parentWindow: source,
        navigate: jest.fn(),
      },
    );

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "reader-center-prepare-suspend",
        detail: { requestId: "suspend-1" },
      }),
    );
    dispatchEvent.mockRestore();
  });
});
