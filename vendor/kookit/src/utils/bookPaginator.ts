export interface PaginationLayout {
  width: number;
  height: number;
  readerMode: "single" | "double" | "scroll";
  textOrientation: string;
  fontSize: string;
  fontFamily: string;
  lineHeight: string;
  paraSpacing: string;
  letterSpacing: string;
  margin: string;
  bookLayout: string;
}

export function paginationFingerprint(layout: PaginationLayout): string {
  return JSON.stringify([
    layout.width,
    layout.height,
    layout.textOrientation,
    layout.fontSize,
    layout.fontFamily,
    layout.lineHeight,
    layout.paraSpacing,
    layout.letterSpacing,
    layout.margin,
    layout.bookLayout,
  ]);
}

function abortError(): DOMException {
  return new DOMException("Book pagination was cancelled", "AbortError");
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function paginateChapterPages(
  chapterCount: number,
  measureChapter: (chapterIndex: number) => Promise<number>,
  signal?: AbortSignal,
  yieldControl: () => Promise<void> = yieldToBrowser,
): Promise<number[]> {
  const pages: number[] = [];
  const count = Math.max(0, Math.floor(chapterCount || 0));
  for (let chapterIndex = 0; chapterIndex < count; chapterIndex += 1) {
    if (signal?.aborted) throw abortError();
    const measured = await measureChapter(chapterIndex);
    if (signal?.aborted) throw abortError();
    pages.push(
      Number.isFinite(measured) ? Math.max(0, Math.floor(measured)) : 0,
    );
    if (chapterIndex + 1 < count) {
      await yieldControl();
    }
  }
  return pages;
}

export function createPaginationMeasurementHost(
  ownerDocument: Document,
  width: number,
  height: number,
): {
  host: HTMLDivElement;
  iframe: HTMLIFrameElement;
  dispose: () => void;
} {
  const host = ownerDocument.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = [
    "position:fixed",
    "visibility:hidden",
    "pointer-events:none",
    "overflow:hidden",
    "left:-100000px",
    "top:0",
    `width:${Math.max(0, Math.floor(width))}px`,
    `height:${Math.max(0, Math.floor(height))}px`,
  ].join(";");
  const iframe = ownerDocument.createElement("iframe");
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  host.appendChild(iframe);
  ownerDocument.body.appendChild(host);
  return { host, iframe, dispose: () => host.remove() };
}

export function buildPageAnchorsFromOffsets(
  offsets: number[],
  pageStride: number,
  totalPage: number,
): number[] {
  const pageCount = Math.max(0, Math.floor(totalPage || 0));
  if (pageCount === 0) return [];
  const stride = Math.max(1, Number.isFinite(pageStride) ? pageStride : 1);
  const anchors = Array<number>(pageCount).fill(-1);
  offsets.forEach((offset, blockIndex) => {
    if (!Number.isFinite(offset)) return;
    const pageIndex = Math.min(
      pageCount - 1,
      Math.max(0, Math.floor(Math.max(0, offset) / stride)),
    );
    if (anchors[pageIndex] === -1) anchors[pageIndex] = blockIndex;
  });
  let lastAnchor = 0;
  return anchors.map((anchor) => {
    if (anchor >= 0) lastAnchor = anchor;
    return lastAnchor;
  });
}
