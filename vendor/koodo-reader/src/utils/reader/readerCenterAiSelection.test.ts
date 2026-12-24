import {
  ReaderCenterAiRequestGate,
  buildReaderCenterSelectionQuestion,
} from "./readerCenterAiSelection";

declare const describe: any;
declare const it: any;
declare const expect: any;

describe("Reader Center selection AI", () => {
  it("uses a dedicated question for a newly selected passage", () => {
    expect(buildReaderCenterSelectionQuestion()).toBe(
      "请结合当前章节解释这段选中文字的含义、作者意图和关键观点。"
    );
  });

  it("invalidates an older answer when a newer selection starts", () => {
    const gate = new ReaderCenterAiRequestGate();
    const first = gate.next();
    expect(gate.isCurrent(first)).toBe(true);
    const second = gate.next();
    expect(second).toBeGreaterThan(first);
    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
  });

  it("can explicitly invalidate an in-flight request", () => {
    const gate = new ReaderCenterAiRequestGate();
    const request = gate.next();
    gate.invalidate();
    expect(gate.isCurrent(request)).toBe(false);
  });
});
