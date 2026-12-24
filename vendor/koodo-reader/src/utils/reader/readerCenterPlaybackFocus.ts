import type { ReaderCenterPlaybackLocator } from "./readerCenterPlaybackBridge";

export interface ReaderCenterPlaybackSearchResult {
  cfi: string;
  excerpt?: string;
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function parseSearchPosition(result: ReaderCenterPlaybackSearchResult): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(result.cfi);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function integerOrNull(value: unknown): number | null {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number.parseInt(value, 10)
        : Number.NaN;
  return Number.isInteger(parsed) ? parsed : null;
}

export function buildReaderCenterPlaybackSearchNeedles(textAnchor: string): string[] {
  const normalized = normalizeText(textAnchor);
  if (!normalized) return [];
  const lengths = [normalized.length, 96, 72, 48, 32, 24];
  const needles: string[] = [];
  for (const length of lengths) {
    if (length < 24) continue;
    const needle = normalized.slice(0, Math.min(normalized.length, length)).trim();
    if (needle.length >= 24 && !needles.includes(needle)) needles.push(needle);
  }
  if (needles.length === 0) needles.push(normalized);
  return needles;
}

export function isReaderCenterPlaybackAnchorVisible(
  textAnchor: string,
  visibleTexts: string[] | null | undefined
): boolean {
  const anchor = normalizeText(textAnchor);
  if (!anchor || !Array.isArray(visibleTexts)) return false;
  return visibleTexts.some((value) => {
    const visible = normalizeText(value);
    return !!visible && (visible.includes(anchor) || anchor.includes(visible));
  });
}

export function chooseReaderCenterPlaybackSearchResult(
  results: ReaderCenterPlaybackSearchResult[] | null | undefined,
  locator: ReaderCenterPlaybackLocator
): ReaderCenterPlaybackSearchResult | null {
  if (!Array.isArray(results) || results.length === 0) return null;
  const valid = results
    .map((result, index) => ({ result, index, position: parseSearchPosition(result) }))
    .filter((entry) => entry.position !== null) as Array<{
      result: ReaderCenterPlaybackSearchResult;
      index: number;
      position: Record<string, unknown>;
    }>;
  if (valid.length === 0) return null;

  let best = valid[0];
  let bestScore = -1;
  for (const entry of valid) {
    let score = 0;
    const chapterIndex = integerOrNull(entry.position.chapterDocIndex);
    if (locator.chapterIndex !== null && chapterIndex === locator.chapterIndex) score += 4;
    if (
      locator.chapterTitle &&
      typeof entry.position.chapterTitle === "string" &&
      entry.position.chapterTitle === locator.chapterTitle
    ) {
      score += 2;
    }
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return best.result;
}

export function parseReaderCenterPlaybackSearchPosition(
  result: ReaderCenterPlaybackSearchResult | null | undefined
): Record<string, unknown> | null {
  return result ? parseSearchPosition(result) : null;
}
