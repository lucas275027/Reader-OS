import React from "react";
import ReaderOsSidebar from "../../pages/manager/ReaderOsSidebar";
import KnowledgeCenterShell from "./KnowledgeCenterShell";
import KnowledgeCardGallery from "./KnowledgeCardGallery";
import type { KnowledgeCardSummary } from "./CreateCardPanel";
import KnowledgeStabilizationVisualState, { resolveKnowledgeStabilizationState } from "./KnowledgeStabilizationVisualState";
import "../../pages/manager/readerUiFoundationV4.css";
import "../../pages/manager/readerUiKnowledgeV4.css";
import "../../pages/manager/readerUiLegacyBoundaryV4.css";
import "../../pages/manager/readerOsSidebar.css";
import "./knowledgeCenterV3VisualFixture.css";

export const KNOWLEDGE_V3_VISUAL_FIXTURE_QUERY =
  "readerVisualFixture=knowledge-center-v3";
export const KNOWLEDGE_V4_VISUAL_FIXTURE_QUERY =
  "readerVisualFixture=knowledge-v4";
export const KNOWLEDGE_V3_VISUAL_DARK_QUERY = "readerVisualTheme=dark";

export function shouldRenderKnowledgeCenterV3VisualFixture(): boolean {
  if (typeof window === "undefined") return false;
  const location = `${window.location.search}${window.location.hash}`;
  return (
    location.includes(KNOWLEDGE_V3_VISUAL_FIXTURE_QUERY) ||
    location.includes(KNOWLEDGE_V4_VISUAL_FIXTURE_QUERY)
  );
}

export function resolveKnowledgeCenterV3VisualTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return `${window.location.search}${window.location.hash}`.includes(
    KNOWLEDGE_V3_VISUAL_DARK_QUERY
  )
    ? "dark"
    : "light";
}

const noop = () => undefined;
const visualNow = 1789185600000;

const visualCards: KnowledgeCardSummary[] = [
  {
    id: "problem-view",
    title: "重新定义“问题观”",
    statement: "面对复杂问题时，先识别问题的边界、假设与因果关系，再进入答案搜索。",
    reflection: "先把问题定义正确，比快速给出答案更重要。",
    cardType: "观点",
    tags: ["问题定义", "结构化思考", "战略"],
    sourceAnnotationIds: ["ann-problem-view"],
    sourceBookKeys: ["mckinsey-structure"],
    relatedCardIds: ["hypothesis", "systems"],
    aiInsight: "这张卡的迁移价值在于：它可以作为任何复杂项目启动时的第一道检查。",
    createdAt: visualNow - 86400000 * 18,
    updatedAt: visualNow - 86400000 * 2,
  },
  {
    id: "structure",
    title: "结构化思考的价值是降低复杂度",
    statement: "结构不是为了把内容分成几块，而是为了找到一条可验证、可沟通的解题路径。",
    reflection: "结构服务于判断，不服务于形式。",
    cardType: "概念",
    tags: ["MECE", "结构化思考"],
    sourceAnnotationIds: ["ann-structure"],
    sourceBookKeys: ["pyramid"],
    relatedCardIds: ["problem-view"],
    createdAt: visualNow - 86400000 * 15,
    updatedAt: visualNow - 86400000 * 4,
  },
  {
    id: "hypothesis",
    title: "好的假设必须可证伪",
    statement: "假设的作用不是提前宣布答案，而是把有限精力集中到最值得验证的关键变量。",
    reflection: "先建立判断，再主动寻找反例。",
    cardType: "方法",
    tags: ["假设驱动", "验证"],
    sourceAnnotationIds: ["ann-hypothesis"],
    sourceBookKeys: ["mckinsey-mind"],
    relatedCardIds: ["problem-view"],
    createdAt: visualNow - 86400000 * 12,
    updatedAt: visualNow - 86400000 * 5,
  },
  {
    id: "systems",
    title: "系统边界决定你看到的因果关系",
    statement: "很多局部最优来自边界画得太窄；扩大观察范围后，原本的答案可能只是新的问题。",
    reflection: "做项目复盘时要主动检查被忽略的系统边界。",
    cardType: "模型",
    tags: ["系统思考", "因果"],
    sourceAnnotationIds: ["ann-systems"],
    sourceBookKeys: ["systems"],
    relatedCardIds: ["problem-view"],
    createdAt: visualNow - 86400000 * 10,
    updatedAt: visualNow - 86400000 * 6,
  },
  {
    id: "judgement",
    title: "专业判断来自可迁移的方法",
    statement: "经验只有被抽象为条件、变量和判断规则，才会成为能够跨行业迁移的能力。",
    reflection: "每次项目结束都要追问：这次经验能否形成下一次可直接调用的方法？",
    cardType: "观点",
    tags: ["判断力", "迁移能力"],
    sourceAnnotationIds: ["ann-judgement"],
    sourceBookKeys: ["mckinsey-mind"],
    relatedCardIds: [],
    createdAt: visualNow - 86400000 * 8,
    updatedAt: visualNow - 86400000 * 7,
  },
  {
    id: "counterfactual",
    title: "反事实思考能暴露隐藏前提",
    statement: "问一句“如果这个条件不存在，结论还成立吗”，往往能快速找到被默认接受的关键假设。",
    reflection: "反事实不是抬杠，而是验证因果。",
    cardType: "问题",
    tags: ["反事实", "批判性思考"],
    sourceAnnotationIds: ["ann-counterfactual"],
    sourceBookKeys: ["thinking"],
    relatedCardIds: ["hypothesis"],
    createdAt: visualNow - 86400000 * 6,
    updatedAt: visualNow - 86400000 * 1,
  },
];

const sourceBookNames: Record<string, string> = {
  "mckinsey-structure": "麦肯锡结构化战略思维",
  pyramid: "金字塔原理",
  "mckinsey-mind": "麦肯锡意识",
  systems: "Thinking in Systems",
  thinking: "The Art of Thinking Clearly",
};

const visualSourceAnnotations = {
  "ann-problem-view": {
    id: "ann-problem-view",
    bookKey: "mckinsey-structure",
    bookTitle: "麦肯锡结构化战略思维",
    chapter: "问题定义",
    quote: "真正的问题解决不是从答案开始，而是从准确界定问题开始。",
    note: "先界定问题，再进入解法。",
    tags: ["问题定义", "结构化思考"],
    createdAt: visualNow - 86400000 * 18,
  },
} as const;

const VisualKnowledgeSourceBridge: React.FC = () => {
  React.useLayoutEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (
        event.source !== window ||
        !data ||
        typeof data !== "object" ||
        data.type !== "reader-center:knowledge-source-request" ||
        typeof data.requestId !== "string"
      ) {
        return;
      }
      const annotationIds = Array.isArray(data.annotationIds)
        ? data.annotationIds.filter(
            (id: unknown): id is string => typeof id === "string"
          )
        : [];
      const annotations = annotationIds.flatMap((id) => {
        const annotation =
          visualSourceAnnotations[id as keyof typeof visualSourceAnnotations];
        return annotation ? [annotation] : [];
      });
      const foundIds = new Set(annotations.map((annotation) => annotation.id));
      window.postMessage(
        {
          type: "reader-center:knowledge-source-result",
          requestId: data.requestId,
          annotations,
          missingIds: annotationIds.filter((id) => !foundIds.has(id)),
        },
        "*"
      );
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);
  return null;
};

const KnowledgeCenterVisualFixture: React.FC = () => (
  <div
    className="reader-v3-visual-fixture reader-v3-knowledge-visual-fixture reader-os-app ros-knowledge-shell is-knowledge-center"
    data-reader-ui-theme={resolveKnowledgeCenterV3VisualTheme()}
  >
    <VisualKnowledgeSourceBridge />
    {/* EXISTING KNOWLEDGE WORKSPACE — deterministic visual evidence only. */}
    <ReaderOsSidebar
      isLibraryActive={false}
      isKnowledgeCenter
      onOpenLibrary={noop}
      onOpenKnowledgeCenter={noop}
      onOpenSettings={noop}
    />
    <KnowledgeCenterShell
      activeSubview={resolveKnowledgeStabilizationState() === "knowledge-center-v3-long-excerpts" ? "excerpt" : "card"}
      searchQuery=""
      layout="grid"
      filters={{ type: "", source: "", tag: "", link: "" }}
      sourceOptions={Object.entries(sourceBookNames).map(([value, label]) => ({
        value,
        label,
      }))}
      tagOptions={["问题定义", "结构化思考", "战略", "验证", "系统思考"]}
      onSubviewChange={noop}
      onSearchChange={noop}
      onLayoutChange={noop}
      onFilterChange={noop}
    >
      <div className="reader-center-knowledge-card-workspace">
        <KnowledgeCardGallery
          cards={visualCards}
          sourceBookNames={sourceBookNames}
          onOpenCard={noop}
        />
      </div>
    </KnowledgeCenterShell>
    <KnowledgeStabilizationVisualState />
  </div>
);

export default KnowledgeCenterVisualFixture;
