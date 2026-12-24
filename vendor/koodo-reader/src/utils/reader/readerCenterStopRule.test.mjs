import test from "node:test";
import assert from "node:assert/strict";
import {
  createReaderCenterStopRule,
  getReaderCenterStopReason,
  formatReaderCenterStopRule,
} from "./readerCenterStopRule.ts";

test("creates continuous, page group, chapter and wall-clock timer rules", () => {
  assert.deepEqual(createReaderCenterStopRule("continuous", 1_000), { type: "continuous" });
  assert.deepEqual(createReaderCenterStopRule("page-group", 1_000), { type: "page-group" });
  assert.deepEqual(createReaderCenterStopRule("chapter", 1_000), { type: "chapter" });
  assert.deepEqual(createReaderCenterStopRule("timer-15", 1_000), {
    type: "timer",
    minutes: 15,
    deadline: 901_000,
  });
  assert.deepEqual(createReaderCenterStopRule("timer-60", 1_000), {
    type: "timer",
    minutes: 60,
    deadline: 3_601_000,
  });
  assert.deepEqual(createReaderCenterStopRule("timer-90", 1_000), {
    type: "timer",
    minutes: 90,
    deadline: 5_401_000,
  });
});

test("stops page group and chapter only after the current semantic segment finishes at their boundary", () => {
  assert.equal(
    getReaderCenterStopReason({ type: "page-group" }, { now: 1_000, isPageEnd: false, isChapterEnd: false }),
    null
  );
  assert.equal(
    getReaderCenterStopReason({ type: "page-group" }, { now: 1_000, isPageEnd: true, isChapterEnd: false }),
    "page-end"
  );
  assert.equal(
    getReaderCenterStopReason({ type: "chapter" }, { now: 1_000, isPageEnd: true, isChapterEnd: false }),
    null
  );
  assert.equal(
    getReaderCenterStopReason({ type: "chapter" }, { now: 1_000, isPageEnd: true, isChapterEnd: true }),
    "chapter-end"
  );
});

test("timer expires by wall clock and continuous mode never auto-stops", () => {
  const timer = createReaderCenterStopRule("timer-30", 10_000);
  assert.equal(getReaderCenterStopReason(timer, { now: timer.deadline - 1, isPageEnd: false, isChapterEnd: false }), null);
  assert.equal(getReaderCenterStopReason(timer, { now: timer.deadline, isPageEnd: false, isChapterEnd: false }), "timer");
  assert.equal(getReaderCenterStopReason({ type: "continuous" }, { now: Number.MAX_SAFE_INTEGER, isPageEnd: true, isChapterEnd: true }), null);
});

test("formats timer remaining time without exposing implementation details", () => {
  const timer = { type: "timer", minutes: 15, deadline: 70_000 };
  assert.equal(formatReaderCenterStopRule(timer, 10_000), "15 分钟 · 01:00");
  assert.equal(formatReaderCenterStopRule(timer, 80_000), "15 分钟 · 00:00");
  assert.equal(formatReaderCenterStopRule({ type: "chapter" }, 0), "当前章节");
});
