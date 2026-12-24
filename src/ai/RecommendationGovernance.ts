export type KnowledgeTagStatus =
  | "ACTIVE"
  | "CANDIDATE"
  | "ALIAS"
  | "DEPRECATED"
  | "BLOCKED";

export type KnowledgeTagKind = "knowledge" | "operational" | "property" | "entity";

export interface KnowledgeTag {
  id: string;
  name: string;
  status: KnowledgeTagStatus;
  kind: KnowledgeTagKind;
  definition: string;
  aliases: string[];
  parentId?: string;
  relatedIds?: string[];
  specificity?: number;
}

export interface KnowledgeTagRegistry {
  schemaVersion: 1;
  tags: KnowledgeTag[];
}

export const DEFAULT_KNOWLEDGE_TAG_REGISTRY: Readonly<KnowledgeTagRegistry> =
  Object.freeze({
    schemaVersion: 1,
    tags: [
      {
        id: "method.structured-thinking",
        name: "结构化思维",
        status: "ACTIVE",
        kind: "knowledge",
        definition: "用清晰结构拆解、分析和表达复杂问题",
        aliases: ["结构思考"],
        specificity: 5,
      },
      {
        id: "method.mece",
        name: "MECE",
        status: "ACTIVE",
        kind: "knowledge",
        definition: "将问题拆分为相互独立且完全穷尽的组成部分",
        aliases: ["相互独立完全穷尽"],
        parentId: "method.structured-thinking",
        specificity: 8,
      },
      {
        id: "method.data-driven",
        name: "数据驱动",
        status: "ACTIVE",
        kind: "knowledge",
        definition: "使用数据和事实支持分析、判断与决策",
        aliases: ["数字说话"],
        specificity: 7,
      },
    ],
  } satisfies KnowledgeTagRegistry);

const TAG_STATUSES = new Set<KnowledgeTagStatus>([
  "ACTIVE",
  "CANDIDATE",
  "ALIAS",
  "DEPRECATED",
  "BLOCKED",
]);
const TAG_KINDS = new Set<KnowledgeTagKind>([
  "knowledge",
  "operational",
  "property",
  "entity",
]);

function parseKnowledgeTag(value: unknown): KnowledgeTag | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const tag = value as Record<string, unknown>;
  if (
    typeof tag.id !== "string" ||
    !tag.id.trim() ||
    tag.id.length > 200 ||
    typeof tag.name !== "string" ||
    !tag.name.trim() ||
    tag.name.length > 100 ||
    !TAG_STATUSES.has(tag.status as KnowledgeTagStatus) ||
    !TAG_KINDS.has(tag.kind as KnowledgeTagKind) ||
    typeof tag.definition !== "string" ||
    tag.definition.length > 1_000 ||
    !Array.isArray(tag.aliases) ||
    !tag.aliases.every((alias) => typeof alias === "string" && alias.length <= 100)
  ) {
    return null;
  }
  return {
    id: tag.id.trim(),
    name: tag.name.trim(),
    status: tag.status as KnowledgeTagStatus,
    kind: tag.kind as KnowledgeTagKind,
    definition: tag.definition.trim(),
    aliases: [...new Set(tag.aliases.map((alias) => alias.trim()).filter(Boolean))],
    ...(typeof tag.parentId === "string" && tag.parentId.trim()
      ? { parentId: tag.parentId.trim() }
      : {}),
    ...(Array.isArray(tag.relatedIds)
      ? {
          relatedIds: tag.relatedIds.filter(
            (id): id is string => typeof id === "string" && id.length <= 200,
          ),
        }
      : {}),
    ...(typeof tag.specificity === "number" && Number.isFinite(tag.specificity)
      ? { specificity: tag.specificity }
      : {}),
  };
}

export function loadKnowledgeTagRegistry(data: unknown): KnowledgeTagRegistry {
  const value =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>).aiTagRegistry
      : null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {
      schemaVersion: 1,
      tags: DEFAULT_KNOWLEDGE_TAG_REGISTRY.tags.map((tag) => ({ ...tag, aliases: [...tag.aliases] })),
    };
  }
  const record = value as Record<string, unknown>;
  if (record.schemaVersion !== 1 || !Array.isArray(record.tags)) {
    return { schemaVersion: 1, tags: [] };
  }
  return {
    schemaVersion: 1,
    tags: record.tags.map(parseKnowledgeTag).filter((tag): tag is KnowledgeTag => tag !== null),
  };
}

export interface RecommendationPolicy {
  maxRecommendations: number;
  minConfidence: number;
  preferredConfidence: number;
  allowEmptyResult: true;
  allowCreateTagInNormalRecommendation: false;
  allowOperationalTags: false;
  allowPropertyTags: false;
  allowEntityTags: false;
  allowBlockedTags: false;
  allowDeprecatedTags: false;
  allowCandidateTags: false;
  canonicalOnly: true;
  preferSpecificTags: true;
  suppressRedundantParents: true;
  deduplicateAliases: true;
  strictRegistryMode: true;
}

export const DEFAULT_RECOMMENDATION_POLICY: Readonly<RecommendationPolicy> =
  Object.freeze({
    maxRecommendations: 3,
    minConfidence: 0.7,
    preferredConfidence: 0.82,
    allowEmptyResult: true,
    allowCreateTagInNormalRecommendation: false,
    allowOperationalTags: false,
    allowPropertyTags: false,
    allowEntityTags: false,
    allowBlockedTags: false,
    allowDeprecatedTags: false,
    allowCandidateTags: false,
    canonicalOnly: true,
    preferSpecificTags: true,
    suppressRedundantParents: true,
    deduplicateAliases: true,
    strictRegistryMode: true,
  });

export interface RecommendationEvidence {
  highlight: string;
  note: string;
  chapter: string;
  context: string;
}

const normalize = (value: string) => value.trim().toLocaleLowerCase();

export function activeKnowledgeTags(tags: KnowledgeTag[]): KnowledgeTag[] {
  return tags.filter((tag) => tag.status === "ACTIVE" && tag.kind === "knowledge");
}

export function retrieveTagCandidates(
  tags: KnowledgeTag[],
  evidence: RecommendationEvidence,
  limit = 20,
): KnowledgeTag[] {
  const text = normalize(
    [evidence.highlight, evidence.note, evidence.chapter, evidence.context].join("\n"),
  );
  return activeKnowledgeTags(tags)
    .map((tag) => {
      const terms = [tag.name, ...tag.aliases].map(normalize).filter(Boolean);
      const directMatches = terms.filter((term) => text.includes(term)).length;
      const definitionTerms = normalize(tag.definition)
        .split(/[\s，。；、：,.!?！？:;]+/)
        .filter((term) => term.length >= 2 && text.includes(term)).length;
      return {
        tag,
        score: directMatches * 100 + definitionTerms * 5 + (tag.specificity ?? 0),
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.tag.name.localeCompare(right.tag.name))
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.tag);
}

interface ModelRecommendation {
  tag_id: string;
  canonical_name: string;
  confidence: number;
  reason: string;
}

function parseModelRecommendations(raw: string): ModelRecommendation[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [];
    const recommendations = (parsed as Record<string, unknown>).recommendations;
    return Array.isArray(recommendations)
      ? recommendations.filter((item): item is ModelRecommendation => {
          if (!item || typeof item !== "object" || Array.isArray(item)) return false;
          const record = item as Record<string, unknown>;
          return (
            typeof record.tag_id === "string" &&
            typeof record.canonical_name === "string" &&
            typeof record.confidence === "number" &&
            Number.isFinite(record.confidence) &&
            typeof record.reason === "string"
          );
        })
      : [];
  } catch {
    return [];
  }
}

export function validateRecommendations(
  raw: string,
  registry: KnowledgeTag[],
  existingTags: string[],
  policy: RecommendationPolicy,
): string[] {
  const eligible = new Map(activeKnowledgeTags(registry).map((tag) => [tag.id, tag]));
  const excludedIds = new Set<string>();
  for (const existing of existingTags.map(normalize)) {
    for (const tag of eligible.values()) {
      if ([tag.name, ...tag.aliases].map(normalize).includes(existing)) {
        excludedIds.add(tag.id);
      }
    }
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of parseModelRecommendations(raw)) {
    const tag = eligible.get(item.tag_id);
    if (
      !tag ||
      item.canonical_name !== tag.name ||
      item.confidence < policy.minConfidence ||
      item.confidence > 1 ||
      excludedIds.has(tag.id) ||
      seen.has(tag.id)
    ) {
      continue;
    }
    seen.add(tag.id);
    result.push(tag.name);
    if (result.length >= policy.maxRecommendations) break;
  }
  return result;
}
