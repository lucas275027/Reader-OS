import { readingProgress } from "../../pages/manager/bookshelfV42/recentReadingModel";
export function formatKnowledgeType(type: string): string {
  return ({quote: "摘录", concept: "概念", viewpoint: "观点", method: "方法", model: "模型", case: "案例", data: "数据", question: "问题"} as Record<string, string>)[type] || type;
}
export function formatReadingPercentage(value: unknown): string | null {
  const progress = readingProgress(value);
  return progress === null ? null : `${progress}%`;
}
export function safeKnowledgeDate(timestamp: number): {iso: string; label: string} | null {
  if (!Number.isFinite(timestamp)) return null;
  const date = new Date(timestamp);
  return Number.isFinite(date.getTime()) ? {iso: date.toISOString(), label: date.toLocaleDateString("zh-CN")} : null;
}

export function matchesKnowledgeSearch(query: string, record: {text?: string; notes?: string; chapter?: string; tag?: string[]}, bookName = ""): boolean {
  const search = query.trim().toLowerCase();
  return !search || [record.text, record.notes, record.chapter, bookName, ...(record.tag || [])].filter(Boolean).join(" ").toLowerCase().includes(search);
}
