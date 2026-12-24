import type { ReaderCenterStopRule } from "./readerCenterPlaybackBridge";
import type { ReaderCenterStopRuleValue } from "./readerCenterStopRule";

export type ReaderCenterPlayerSettingsPanel = "voice" | "speed" | "stop" | null;

export const READER_CENTER_SPEED_PRESETS = [
  { value: "0.8", label: "0.8×" },
  { value: "1", label: "1.0×" },
  { value: "1.2", label: "1.2×" },
  { value: "1.5", label: "1.5×" },
  { value: "2", label: "2.0×" },
] as const;

export const READER_CENTER_STOP_OPTIONS: Array<{
  value: ReaderCenterStopRuleValue;
  label: string;
}> = [
  { value: "continuous", label: "连续朗读" },
  { value: "page-group", label: "当前页组读完" },
  { value: "chapter", label: "当前章节读完" },
  { value: "timer-15", label: "15 分钟" },
  { value: "timer-30", label: "30 分钟" },
  { value: "timer-60", label: "60 分钟" },
  { value: "timer-90", label: "90 分钟" },
];

export function getReaderCenterStopRuleLabel(rule: ReaderCenterStopRule): string {
  if (rule.type === "page-group") return "当前页组读完";
  if (rule.type === "chapter") return "当前章节读完";
  if (rule.type === "timer") return `${rule.minutes} 分钟`;
  return "连续朗读";
}
