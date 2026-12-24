import type { ReaderCenterPlaybackLocator } from "./readerCenterPlaybackBridge";

interface PlaybackLocatorInput {
  bookKey: string;
  position: Record<string, unknown> | null | undefined;
  progress: { currentPage?: unknown } | null | undefined;
  route: string | null | undefined;
  segmentIndex: number;
  segmentCount: number;
  text: string;
}

function integerOrNull(value: unknown, minimum: number): number | null {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number.parseInt(value, 10)
        : Number.NaN;
  return Number.isInteger(parsed) && parsed >= minimum ? parsed : null;
}

export function buildReaderCenterPlaybackLocator(
  input: PlaybackLocatorInput
): ReaderCenterPlaybackLocator {
  const position = input.position || {};
  const chapterTitle =
    typeof position.chapterTitle === "string"
      ? position.chapterTitle.slice(0, 1_000)
      : "";
  const chapterIndex = integerOrNull(position.chapterDocIndex, 0);
  const logicalPage = integerOrNull(input.progress?.currentPage, 1);
  const route =
    typeof input.route === "string" && input.route.startsWith("#/")
      ? input.route.slice(0, 2_000)
      : null;
  const segmentCount = Math.max(1, Math.trunc(input.segmentCount || 1));
  const segmentIndex = Math.max(
    0,
    Math.min(segmentCount - 1, Math.trunc(input.segmentIndex || 0))
  );
  return {
    bookKey: input.bookKey.slice(0, 300),
    chapterIndex,
    chapterTitle,
    logicalPage,
    route,
    segmentIndex,
    segmentCount,
    textAnchor: input.text.trim().slice(0, 240),
  };
}
