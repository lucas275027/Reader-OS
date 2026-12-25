import { describe, expect, it } from "vitest";
import {
  knowledgeCardFilePath,
  parseKnowledgeCardMarkdown,
  renderKnowledgeCardMarkdown,
} from "../src/knowledge/KnowledgeCardMarkdown";
import type { ReaderCenterKnowledgeCard } from "../src/knowledge/KnowledgeCardModels";

const card: ReaderCenterKnowledgeCard = {
  id: "kc-mece-01",
  title: "MECE / 分解原则",
  statement: "任何复杂问题都应被拆解成相互独立、完全穷尽的子问题。",
  reflection: "它的价值不是列清单，而是建立不重不漏的分析边界。",
  cardType: "method",
  tags: ["结构化思维", "问题拆解"],
  sourceAnnotationIds: ["ann-1", "ann-2"],
  sourceBookKeys: ["book-a", "book-b"],
  relatedCardIds: ["kc-issue-tree"],
  aiInsight: "可以与问题树配合使用。",
  createdAt: Date.UTC(2026, 8, 10, 4, 0),
  updatedAt: Date.UTC(2026, 8, 10, 4, 5),
};

describe("KnowledgeCardMarkdown", () => {
  it("round-trips Unicode content and relationships deterministically", () => {
    const markdown = renderKnowledgeCardMarkdown(card);
    const parsed = parseKnowledgeCardMarkdown(markdown);
    expect(parsed).toEqual(card);
    expect(renderKnowledgeCardMarkdown(parsed!)).toBe(markdown);
    expect(markdown).toContain("## 我的理解");
    expect(markdown).toContain("## AI 洞察");
  });

  it("creates a human-readable safe card path", () => {
    expect(knowledgeCardFilePath(card)).toBe(
      "Reader Center/Knowledge Cards/MECE - 分解原则--kc-mece-01.md",
    );
  });

  it("returns null for malformed or incomplete files", () => {
    expect(parseKnowledgeCardMarkdown("# missing frontmatter")).toBeNull();
    const missingStatement = renderKnowledgeCardMarkdown(card).replace(
      "## 核心知识",
      "## 其他",
    );
    expect(parseKnowledgeCardMarkdown(missingStatement)).toBeNull();
    const malformed = renderKnowledgeCardMarkdown(card).replace(
      'reader-center-card-type: "method"',
      'reader-center-card-type: "unsupported"',
    );
    expect(parseKnowledgeCardMarkdown(malformed)).toBeNull();
  });
});
