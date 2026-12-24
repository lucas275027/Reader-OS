import type {
  ReaderCenterPlaybackEndedReason,
  ReaderCenterStopRule,
} from "./readerCenterPlaybackBridge";

export type ReaderCenterStopRuleValue =
  | "continuous"
  | "page-group"
  | "chapter"
  | "timer-15"
  | "timer-30"
  | "timer-60"
  | "timer-90";

interface StopBoundary {
  now: number;
  isPageEnd: boolean;
  isChapterEnd: boolean;
}

export function createReaderCenterStopRule(
  value: ReaderCenterStopRuleValue,
  now = Date.now()
): ReaderCenterStopRule {
  if (value === "page-group") return { type: "page-group" };
  if (value === "chapter") return { type: "chapter" };
  if (value.startsWith("timer-")) {
    const minutes = Number.parseInt(value.slice("timer-".length), 10) as
      | 15
      | 30
      | 60
      | 90;
    if (minutes === 15 || minutes === 30 || minutes === 60 || minutes === 90) {
      return {
        type: "timer",
        minutes,
        deadline: now + minutes * 60_000,
      };
    }
  }
  return { type: "continuous" };
}

export function getReaderCenterStopReason(
  rule: ReaderCenterStopRule,
  boundary: StopBoundary
): ReaderCenterPlaybackEndedReason | null {
  if (rule.type === "timer" && boundary.now >= rule.deadline) return "timer";
  if (rule.type === "page-group" && boundary.isPageEnd) return "page-end";
  if (rule.type === "chapter" && boundary.isChapterEnd) return "chapter-end";
  return null;
}

export function formatReaderCenterStopRule(
  rule: ReaderCenterStopRule,
  now = Date.now()
): string {
  if (rule.type === "page-group") return "当前页组";
  if (rule.type === "chapter") return "当前章节";
  if (rule.type === "timer") {
    const remaining = Math.max(0, rule.deadline - now);
    const totalSeconds = Math.ceil(remaining / 1_000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${rule.minutes} 分钟 · ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return "连续朗读";
}
