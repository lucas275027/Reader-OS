export interface AnnotationTimelineBlock {
  id: string;
  createdAt: number | null;
  body: string;
  sourceOrder: number;
}

interface ParsedTimeline {
  blocks: AnnotationTimelineBlock[];
  firstBlockStart: number | null;
}

const START_MARKER =
  /^(?:%% rc-start:([^:\r\n]+):(\d+|unknown) %%|<!-- rc-start:([^:\r\n]+):(\d+|unknown) -->)[ \t]*$/gm;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function skipBlankLines(markdown: string, index: number): number {
  const blankLines = markdown.slice(index).match(/^(?:[ \t]*\r?\n)+/);
  return index + (blankLines?.[0].length ?? 0);
}

function inferLegacyCreatedAt(id: string): number | null {
  if (!/^\d{10,16}$/.test(id)) return null;
  const value = Number(id);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function parseAnnotationTimeline(markdown: string): ParsedTimeline {
  const blocks: AnnotationTimelineBlock[] = [];
  const claimedRanges: Array<{ start: number; end: number }> = [];

  START_MARKER.lastIndex = 0;
  for (const startMatch of markdown.matchAll(START_MARKER)) {
    const start = startMatch.index ?? 0;
    const bodyStart = skipBlankLines(markdown, start + startMatch[0].length);
    const id = startMatch[1] ?? startMatch[3];
    const endPattern = new RegExp(
      `^(?:%% rc-end:${escapeRegExp(id)} %%|<!-- rc-end:${escapeRegExp(id)} -->)[ \\t]*$`,
      "gm",
    );
    endPattern.lastIndex = bodyStart;
    const endMatch = endPattern.exec(markdown);
    if (!endMatch) continue;

    const rawTimestamp = startMatch[2] ?? startMatch[4];
    const parsedTimestamp = rawTimestamp === "unknown" ? null : Number(rawTimestamp);
    blocks.push({
      id,
      createdAt:
        parsedTimestamp !== null && Number.isSafeInteger(parsedTimestamp)
          ? parsedTimestamp
          : null,
      body: markdown.slice(bodyStart, endMatch.index).trim(),
      sourceOrder: blocks.length,
    });
    claimedRanges.push({
      start,
      end: endMatch.index + endMatch[0].length,
    });
  }

  const legacyMarkers = [...markdown.matchAll(/^\^rc-([^\r\n]+?)[ \t]*$/gm)].filter(
    (marker) => {
      const index = marker.index ?? 0;
      return !claimedRanges.some(
        (range) => index >= range.start && index < range.end,
      );
    },
  );

  let previousEnd: number | null = null;
  let firstLegacyStart: number | null = null;
  for (const marker of legacyMarkers) {
    const markerStart = marker.index ?? 0;
    let start: number;
    if (previousEnd !== null) {
      start = skipBlankLines(markdown, previousEnd);
    } else {
      const timelineHeading = /^## (?:阅读时间线|阅读摘录)[ \t]*$/m.exec(
        markdown.slice(0, markerStart),
      );
      if (timelineHeading) {
        start = skipBlankLines(
          markdown,
          timelineHeading.index + timelineHeading[0].length,
        );
      } else {
        const firstAnnotationHeading = /^## [^\r\n]*$/m.exec(
          markdown.slice(0, markerStart),
        );
        if (!firstAnnotationHeading) continue;
        start = firstAnnotationHeading.index;
      }
      firstLegacyStart = start;
    }
    const end = markerStart + marker[0].length;
    const id = marker[1].trim();
    blocks.push({
      id,
      createdAt: inferLegacyCreatedAt(id),
      body: markdown.slice(start, end).trim(),
      sourceOrder: blocks.length,
    });
    previousEnd = end;
  }

  const newFirstStart = claimedRanges.reduce<number | null>(
    (earliest, range) =>
      earliest === null || range.start < earliest ? range.start : earliest,
    null,
  );
  return {
    blocks,
    firstBlockStart:
      newFirstStart === null
        ? firstLegacyStart
        : firstLegacyStart === null
          ? newFirstStart
          : Math.min(newFirstStart, firstLegacyStart),
  };
}

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

function dateLabel(timestamp: number): string {
  const date = new Date(timestamp);
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}  ${weekdays[date.getDay()]}`;
}

export function timeLabel(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function sortAnnotationTimeline(
  blocks: AnnotationTimelineBlock[],
): AnnotationTimelineBlock[] {
  return [...blocks].sort((left, right) => {
    if (left.createdAt === null && right.createdAt === null) {
      return left.sourceOrder - right.sourceOrder;
    }
    if (left.createdAt === null) return 1;
    if (right.createdAt === null) return -1;
    if (left.createdAt !== right.createdAt) return right.createdAt - left.createdAt;
    return right.id.localeCompare(left.id, "zh-CN");
  });
}

export function renderAnnotationTimeline(
  blocks: AnnotationTimelineBlock[],
  summary = "",
): string {
  const lines = ["## 阅读摘录"];
  if (summary) lines.push("", summary);
  let currentDate: string | null = null;

  for (const block of sortAnnotationTimeline(blocks)) {
    const nextDate =
      block.createdAt === null ? "时间未知" : dateLabel(block.createdAt);
    if (nextDate !== currentDate) {
      lines.push("", `### ${nextDate}`);
      currentDate = nextDate;
    }
    lines.push(
      "",
      `<!-- rc-start:${block.id}:${block.createdAt ?? "unknown"} -->`,
      block.body.trim(),
      `<!-- rc-end:${block.id} -->`,
    );
  }

  return `${lines.join("\n").trimEnd()}\n`;
}
