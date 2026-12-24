import { getLatestReaderCenterAiExchange } from "./readerCenterAiAnswerActions";

declare const describe: any;
declare const it: any;
declare const expect: any;

describe("Reader Center AI answer actions", () => {
  it("targets the latest completed assistant answer and its matching question", () => {
    const latest = getLatestReaderCenterAiExchange([
      { role: "user", content: "第一个问题" },
      { role: "assistant", content: "第一个回答" },
      { role: "user", content: "继续追问" },
      { role: "assistant", content: "最新回答" },
    ]);

    expect(latest).toEqual({
      question: "继续追问",
      answer: "最新回答",
    });
  });

  it("returns null until an assistant answer has completed", () => {
    expect(
      getLatestReaderCenterAiExchange([
        { role: "user", content: "还在等待回答" },
      ])
    ).toBeNull();
  });

  it("keeps a usable fallback question for imported assistant-only history", () => {
    expect(
      getLatestReaderCenterAiExchange([
        { role: "assistant", content: "历史回答" },
      ])
    ).toEqual({ question: "AI问书摘要", answer: "历史回答" });
  });
});
