import test from "node:test";
import assert from "node:assert/strict";
import { buildReaderCenterPlaybackLocator } from "./readerCenterPlaybackLocator.ts";

test("builds a bounded playback locator from rendition position and progress", () => {
  const locator = buildReaderCenterPlaybackLocator({
    bookKey: "book-1",
    position: { chapterDocIndex: "3", chapterTitle: "第三章" },
    progress: { currentPage: 46 },
    route: "#/read/book-1",
    segmentIndex: 22,
    segmentCount: 66,
    text: "  这是当前正在朗读的一段文字，用于返回朗读位置。  ",
  });
  assert.deepEqual(locator, {
    bookKey: "book-1",
    chapterIndex: 3,
    chapterTitle: "第三章",
    logicalPage: 46,
    route: "#/read/book-1",
    segmentIndex: 22,
    segmentCount: 66,
    textAnchor: "这是当前正在朗读的一段文字，用于返回朗读位置。",
  });
});

test("uses nulls for unavailable chapter/page/route while preserving segment", () => {
  const locator = buildReaderCenterPlaybackLocator({
    bookKey: "book-1",
    position: {},
    progress: null,
    route: "not-a-reader-route",
    segmentIndex: 0,
    segmentCount: 1,
    text: "hello",
  });
  assert.equal(locator.chapterIndex, null);
  assert.equal(locator.logicalPage, null);
  assert.equal(locator.route, null);
  assert.equal(locator.textAnchor, "hello");
});
