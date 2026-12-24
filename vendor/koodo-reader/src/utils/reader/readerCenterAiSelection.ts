export const buildReaderCenterSelectionQuestion = () =>
  "请结合当前章节解释这段选中文字的含义、作者意图和关键观点。";

export class ReaderCenterAiRequestGate {
  private currentRequest = 0;

  next(): number {
    this.currentRequest += 1;
    return this.currentRequest;
  }

  invalidate(): void {
    this.currentRequest += 1;
  }

  isCurrent(requestToken: number): boolean {
    return requestToken === this.currentRequest;
  }
}
