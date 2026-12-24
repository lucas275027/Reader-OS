import {
  requestReaderCenterAi,
  requestReaderCenterAiStatus,
} from "./readerCenterHostBridge";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("Reader Center host AI bridge", () => {
  it("requests AI status from the trusted parent and resolves its response", async () => {
    const target = new EventTarget();
    const parentWindow = { postMessage: jest.fn() } as any;
    const promise = requestReaderCenterAiStatus({
      parentWindow,
      messageTarget: target,
      requestId: "status-1",
      timeoutMs: 1000,
    });
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      { type: "reader-center:ai-reading-status-request", requestId: "status-1" },
      "*"
    );
    target.dispatchEvent(
      new MessageEvent("message", {
        source: parentWindow,
        data: {
          type: "reader-center:ai-reading-status",
          requestId: "status-1",
          configured: true,
        },
      })
    );
    await expect(promise).resolves.toEqual({ configured: true });
  });

  it("asks the host with book context and resolves only the matching answer", async () => {
    const target = new EventTarget();
    const parentWindow = { postMessage: jest.fn() } as any;
    const promise = requestReaderCenterAi(
      {
        bookKey: "book-1",
        bookTitle: "真实需求",
        chapter: "第二章",
        question: "解释这段话",
        selectedText: "基础设施之争是王者之战。",
        context: "当前阅读正文",
        history: [],
      },
      {
        parentWindow,
        messageTarget: target,
        requestId: "ask-1",
        timeoutMs: 1000,
      }
    );
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "reader-center:ai-reading-query",
        requestId: "ask-1",
        question: "解释这段话",
      }),
      "*"
    );
    target.dispatchEvent(
      new MessageEvent("message", {
        source: parentWindow,
        data: {
          type: "reader-center:ai-reading-result",
          requestId: "ask-1",
          answer: "这是回答",
        },
      })
    );
    await expect(promise).resolves.toBe("这是回答");
  });
});
