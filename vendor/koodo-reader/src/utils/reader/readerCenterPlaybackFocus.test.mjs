import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReaderCenterPlaybackSearchNeedles,
  chooseReaderCenterPlaybackSearchResult,
  isReaderCenterPlaybackAnchorVisible,
} from "./readerCenterPlaybackFocus.ts";

test("builds progressively shorter stable search needles from the spoken text anchor", () => {
  const needles = buildReaderCenterPlaybackSearchNeedles(
    "  这是当前正在朗读的一整段文字。它应该用于从全书重新定位声音所在位置，而不是使用用户手动翻页后的 viewport。  "
  );

  assert.equal(needles[0], "这是当前正在朗读的一整段文字。它应该用于从全书重新定位声音所在位置，而不是使用用户手动翻页后的 viewport。");
  assert.ok(needles.length >= 2);
  assert.ok(needles.every((needle) => needle.length >= 24));
  assert.equal(new Set(needles).size, needles.length);
});

test("prefers a search result from the recorded playback chapter when duplicate text exists", () => {
  const results = [
    {
      excerpt: "重复出现的句子",
      cfi: JSON.stringify({ chapterDocIndex: 2, chapterTitle: "第二章", text: "重复出现的句子" }),
    },
    {
      excerpt: "重复出现的句子",
      cfi: JSON.stringify({ chapterDocIndex: 7, chapterTitle: "第七章", text: "重复出现的句子" }),
    },
  ];

  const chosen = chooseReaderCenterPlaybackSearchResult(results, {
    bookKey: "book-1",
    chapterIndex: 7,
    chapterTitle: "第七章",
    logicalPage: 46,
    route: "#/read/book-1",
    segmentIndex: 10,
    segmentCount: 50,
    textAnchor: "重复出现的句子",
  });

  assert.equal(JSON.parse(chosen.cfi).chapterDocIndex, 7);
});

test("falls back to the first valid result when playback chapter metadata is unavailable", () => {
  const results = [
    { excerpt: "目标文字", cfi: JSON.stringify({ chapterDocIndex: 4, text: "目标文字" }) },
    { excerpt: "目标文字", cfi: "not-json" },
  ];

  const chosen = chooseReaderCenterPlaybackSearchResult(results, {
    bookKey: "book-1",
    chapterIndex: null,
    chapterTitle: "",
    logicalPage: null,
    route: null,
    segmentIndex: 0,
    segmentCount: 1,
    textAnchor: "目标文字",
  });

  assert.equal(JSON.parse(chosen.cfi).chapterDocIndex, 4);
});


test("only trusts the viewport position while the spoken anchor is actually visible", () => {
  assert.equal(
    isReaderCenterPlaybackAnchorVisible("当前正在朗读的这一句", [
      "这是同一段里的前文，当前正在朗读的这一句，后面还有内容。",
    ]),
    true
  );
  assert.equal(
    isReaderCenterPlaybackAnchorVisible("当前正在朗读的这一句", [
      "用户已经手动翻到了完全不同的一页。",
    ]),
    false
  );
});
