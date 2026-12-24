export interface BookPageMap {
    chapterPages: number[];
    chapterOffsets: number[];
    chapterPageAnchors: number[][];
    totalPage: number;
}
export interface PageProgress {
    currentPage: number;
    totalPage: number;
}
export declare function createBookPageMap(chapterPages: number[], chapterPageAnchors?: number[][]): BookPageMap;
export declare function toBookPageProgress(map: BookPageMap, chapterIndex: number, chapterPhysicalPage: number): PageProgress;
export declare function locateBookPage(map: BookPageMap, targetPage: number): {
    chapterIndex: number;
    chapterPage: number;
};
export declare function logicalPageForBlockIndex(map: BookPageMap, chapterIndex: number, blockIndex: number): number;
export declare function blockIndexForBookPage(map: BookPageMap, targetPage: number): {
    chapterIndex: number;
    chapterPage: number;
    blockIndex: number;
};
export declare function normalizeChapterProgress(progress: PageProgress, readerMode: string): PageProgress;
