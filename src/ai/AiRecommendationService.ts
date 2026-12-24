import {
  activeKnowledgeTags,
  retrieveTagCandidates,
  validateRecommendations,
  type KnowledgeTag,
  type KnowledgeTagRegistry,
  type RecommendationPolicy,
} from "./RecommendationGovernance";
import type { ReaderCenterAiTagRequest } from "../runtime/ReaderCenterProtocol";

export interface RecommendationMessage {
  role: "system" | "user";
  content: string;
}

export interface RecommendationResult {
  tags: string[];
  message?: string;
}

const SYSTEM_INSTRUCTION = `你是 Reader Center 的“受控知识标签分类器”。
你的任务不是生成标签，而是从 candidate_tags 中选择最准确的 0–3 个知识标签。
禁止创造 candidate_tags 中不存在的新标签。只能输出 ACTIVE Knowledge Tags。
不得推荐 Operational、Property、Entity、Blocked、Deprecated 或 Candidate 标签。
根据 definition 判断核心语义，不得仅因原文或章节标题出现某个词就推荐。
Alias 只用于识别，最终输出 canonical tag。existing_tags 及其 Alias 不得重复推荐。
不为了凑数量推荐标签；没有合适标签时返回空数组；confidence 低于 0.70 不得输出。
只返回 JSON，不得返回 Markdown 或解释性正文。
格式：{"recommendations":[{"tag_id":"xxx","canonical_name":"xxx","confidence":0.91,"reason":"一句简短理由"}]}`;

export function buildRecommendationMessages(
  input: ReaderCenterAiTagRequest,
  candidates: readonly KnowledgeTag[],
): RecommendationMessage[] {
  return [
    { role: "system", content: SYSTEM_INSTRUCTION },
    {
      role: "user",
      content: JSON.stringify({
        highlight: input.quote,
        note: input.note,
        chapter: input.chapter,
        context: input.context,
        existing_tags: input.existingTags,
        candidate_tags: candidates.map((tag) => ({
          id: tag.id,
          canonical_name: tag.name,
          definition: tag.definition,
          aliases: tag.aliases,
          parent_id: tag.parentId,
        })),
      }),
    },
  ];
}

function compatibilityTags(names: string[]): KnowledgeTag[] {
  const excluded = /^(来源|source|状态|status|作者|书名|reader center|微信读书)[\s/:_-]*/i;
  return [...new Set(names.map((name) => name.trim()).filter(Boolean))]
    .filter((name) => name.length <= 100 && !excluded.test(name))
    .map((name, index) => ({
      id: `compatibility.${index}`,
      name,
      status: "ACTIVE" as const,
      kind: "knowledge" as const,
      definition: `Vault 中已有的兼容标签：${name}`,
      aliases: [],
    }));
}

export async function recommendAnnotationTags(options: {
  input: ReaderCenterAiTagRequest;
  registry: KnowledgeTagRegistry;
  policy: RecommendationPolicy;
  compatibilityMode: boolean;
  classify: (
    candidates: KnowledgeTag[],
    messages: RecommendationMessage[],
  ) => Promise<string>;
}): Promise<RecommendationResult> {
  const standardTags = activeKnowledgeTags(options.registry.tags);
  const pool =
    standardTags.length > 0
      ? standardTags
      : options.compatibilityMode
        ? compatibilityTags(options.input.vaultTags)
        : [];
  if (pool.length === 0) {
    return {
      tags: [],
      message: options.compatibilityMode
        ? "暂无可用标准标签"
        : "尚未配置标准知识标签",
    };
  }
  const retrieved = retrieveTagCandidates(pool, {
    highlight: options.input.quote,
    note: options.input.note,
    chapter: options.input.chapter,
    context: options.input.context,
  });
  const candidates = pool.length <= 30 ? pool : retrieved;
  if (candidates.length === 0) {
    return { tags: [], message: "暂无合适的标准标签" };
  }
  const raw = await options.classify(
    candidates,
    buildRecommendationMessages(options.input, candidates),
  );
  const tags = validateRecommendations(
    raw,
    candidates,
    options.input.existingTags,
    options.policy,
  );
  return tags.length > 0
    ? { tags }
    : { tags: [], message: "暂无合适的标准标签" };
}
