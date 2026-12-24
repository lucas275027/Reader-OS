import { formatKnowledgeType, formatReadingPercentage, safeKnowledgeDate, matchesKnowledgeSearch } from "./knowledgePresentation";
declare const test: any, expect: any;
test("reading proportions are readable without inventing missing progress", () => {
  expect(formatReadingPercentage(0)).toBe("0%");
  expect(formatReadingPercentage(.0681911508441522)).toBe("7%");
  for (const value of ["", undefined, -1, 1.2, "locator", "0.2garbage"]) expect(formatReadingPercentage(value)).toBeNull();
});
test("knowledge type labels are Chinese and unknown values survive", () => {
  expect(formatKnowledgeType("quote")).toBe("摘录");
  expect(formatKnowledgeType("concept")).toBe("概念");
  expect(formatKnowledgeType("viewpoint")).toBe("观点");
  expect(formatKnowledgeType("custom")).toBe("custom");
});
test("invalid legacy dates cannot crash the gallery", () => {
  expect(safeKnowledgeDate(NaN)).toBeNull();
  expect(safeKnowledgeDate(1e20)).toBeNull();
  expect(safeKnowledgeDate(0)?.iso).toBe("1970-01-01T00:00:00.000Z");
});
test("excerpt and note search covers content book chapter and tags", () => {
  const record = {text: "Reader layout", notes: "我的想法", chapter: "第一章", tag: ["阅读"]};
  expect(matchesKnowledgeSearch("READER", record, "书名")).toBe(true);
  expect(matchesKnowledgeSearch("想法", record, "书名")).toBe(true);
  expect(matchesKnowledgeSearch("阅读", record, "书名")).toBe(true);
  expect(matchesKnowledgeSearch("书名", record, "书名")).toBe(true);
  expect(matchesKnowledgeSearch("未匹配", record, "书名")).toBe(false);
});
