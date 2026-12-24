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
export declare function paginationFingerprint(layout: PaginationLayout): string;
export declare function paginateChapterPages(chapterCount: number, measureChapter: (chapterIndex: number) => Promise<number>, signal?: AbortSignal, yieldControl?: () => Promise<void>): Promise<number[]>;
export declare function createPaginationMeasurementHost(ownerDocument: Document, width: number, height: number): {
    host: HTMLDivElement;
    iframe: HTMLIFrameElement;
    dispose: () => void;
};
export declare function buildPageAnchorsFromOffsets(offsets: number[], pageStride: number, totalPage: number): number[];
