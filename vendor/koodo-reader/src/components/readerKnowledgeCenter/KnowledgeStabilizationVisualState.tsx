import React from "react";
import KnowledgeCardGallery from "./KnowledgeCardGallery";
import type { KnowledgeCardSummary } from "./CreateCardPanel";
import "./knowledgeStabilizationVisualState.css";

export type KnowledgeStabilizationState =
  | "knowledge-center-v3-mixed-cards"
  | "knowledge-center-v3-long-excerpts"
  | "";

export function resolveKnowledgeStabilizationState(): KnowledgeStabilizationState {
  if (typeof window === "undefined") return "";
  const query = `${window.location.search}${window.location.hash}`;
  if (query.includes("readerVisualFixture=knowledge-center-v3-mixed-cards")) {
    return "knowledge-center-v3-mixed-cards";
  }
  if (query.includes("readerVisualFixture=knowledge-center-v3-long-excerpts")) {
    return "knowledge-center-v3-long-excerpts";
  }
  return "";
}

const visualNow = 1789185600000;
const mixedCards: KnowledgeCardSummary[] = [
  {
    id: "mixed-long",
    title: "重新定义问题后再进入答案搜索",
    statement:
      "面对复杂问题时，先识别问题的边界、假设与因果关系。这个验收卡故意保留更长的正文与更多标签，用来验证不同内容高度进入同一个网格后，下一行仍然保持正常文档流，不发生卡片覆盖。",
    reflection: "结构服务于判断，而不是形式。",
    cardType: "观点",
    tags: ["问题定义", "结构化思考", "跨场景迁移", "复杂问题", "长内容验收"],
    sourceAnnotationIds: ["mixed-ann-1"],
    sourceBookKeys: ["mckinsey-structure"],
    relatedCardIds: ["mixed-short"],
    createdAt: visualNow - 86400000 * 6,
    updatedAt: visualNow,
  },
  {
    id: "mixed-short",
    title: "短卡",
    statement: "短卡用于制造明确的卡片高度差。",
    reflection: "短内容也应稳定布局。",
    cardType: "概念",
    tags: ["短卡"],
    sourceAnnotationIds: ["mixed-ann-2"],
    sourceBookKeys: ["pyramid"],
    relatedCardIds: ["mixed-long"],
    createdAt: visualNow - 86400000 * 5,
    updatedAt: visualNow,
  },
  {
    id: "mixed-medium",
    title: "假设必须能够被证伪",
    statement: "假设不是提前宣布答案，而是把精力集中到最值得验证的关键变量。",
    reflection: "主动寻找反例。",
    cardType: "方法",
    tags: ["假设驱动", "验证", "判断"],
    sourceAnnotationIds: ["mixed-ann-3"],
    sourceBookKeys: ["mckinsey-mind"],
    relatedCardIds: [],
    createdAt: visualNow - 86400000 * 4,
    updatedAt: visualNow,
  },
  {
    id: "mixed-system",
    title: "系统边界决定你看到的因果关系",
    statement:
      "局部最优经常来自边界画得太窄。扩大观察范围后，原本看似正确的答案可能只是制造下一轮问题的条件。",
    reflection: "复盘时主动检查被忽略的系统边界。",
    cardType: "模型",
    tags: ["系统思考", "因果"],
    sourceAnnotationIds: ["mixed-ann-4"],
    sourceBookKeys: ["systems"],
    relatedCardIds: [],
    createdAt: visualNow - 86400000 * 3,
    updatedAt: visualNow,
  },
];

const sourceBookNames: Record<string, string> = {
  "mckinsey-structure": "麦肯锡结构化战略思维",
  pyramid: "金字塔原理",
  "mckinsey-mind": "麦肯锡意识",
  systems: "Thinking in Systems",
};

const excerpts = Array.from({ length: 12 }, (_, index) => ({
  id: `visual-excerpt-${index + 1}`,
  quote:
    index === 11
      ? "这是长摘录验收状态的最后一条内容。只要滚动容器的所有权正确，用户就必须能够滚动到这里，并完整看到卡片底部。"
      : `第 ${index + 1} 条摘录用于验证知识中心长内容滚动。内容区域应该拥有唯一、明确的纵向滚动责任，而不是被外层固定高度或 overflow 规则截断。`,
  chapter: `第 ${Math.floor(index / 3) + 1} 章 · 结构化阅读`,
  date: `2026/9/${String(14 - Math.min(index, 9)).padStart(2, "0")}`,
}));

const noop = () => undefined;

const KnowledgeStabilizationVisualState: React.FC = () => {
  const state = resolveKnowledgeStabilizationState();
  if (!state) return null;

  if (state === "knowledge-center-v3-mixed-cards") {
    return (
      <section
        className="reader-v3-knowledge-state-evidence is-mixed-cards"
        data-reader-visual-state={state}
        aria-label="知识卡高低混排验收状态"
      >
        <KnowledgeCardGallery
          cards={mixedCards}
          sourceBookNames={sourceBookNames}
          onOpenCard={noop}
        />
      </section>
    );
  }

  return (
    <section
      className="reader-v3-knowledge-state-evidence is-long-excerpts"
      data-reader-visual-state={state}
      aria-label="长摘录滚动验收状态"
    >
      <div className="reader-center-knowledge-excerpt-list">
        {excerpts.map((excerpt, index) => (
          <article className="reader-center-knowledge-excerpt" key={excerpt.id}>
            <div className="reader-center-knowledge-excerpt-body">
              <blockquote>{excerpt.quote}</blockquote>
              {index % 3 === 0 ? (
                <div className="reader-center-knowledge-excerpt-tags">
                  <span>#结构化思维</span>
                  <span>#阅读方法</span>
                </div>
              ) : null}
              <div className="reader-center-knowledge-excerpt-meta">
                <span>《麦肯锡结构化战略思维》</span>
                <span>{excerpt.chapter}</span>
                <span>{excerpt.date}</span>
              </div>
            </div>
            <div className="reader-center-knowledge-excerpt-actions" aria-hidden="true">
              <button type="button">编辑</button>
              <button type="button">复制</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default KnowledgeStabilizationVisualState;
