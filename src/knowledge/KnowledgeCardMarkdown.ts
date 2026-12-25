import {
  isKnowledgeCardType,
  normalizeKnowledgeCard,
  type ReaderCenterKnowledgeCard,
} from "./KnowledgeCardModels";

export const KNOWLEDGE_CARD_ROOT = "Reader Center/Knowledge Cards";

function safeSegment(value: string, fallback: string): string {
  const safe = value
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/-+/g, "-")
    .replace(/^[ .-]+|[ .-]+$/g, "")
    .slice(0, 100);
  return safe || fallback;
}

function safeIdentifier(value: string): string {
  return (
    value
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}_-]+/gu, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120) || "card"
  );
}

function frontmatterLine(key: string, value: unknown): string {
  return `${key}: ${JSON.stringify(value)}`;
}

export function knowledgeCardFilePath(card: ReaderCenterKnowledgeCard, folder = KNOWLEDGE_CARD_ROOT): string {
  const normalized = normalizeKnowledgeCard(card);
  return `${folder}/${safeSegment(normalized.title, "知识卡")}--${safeIdentifier(normalized.id)}.md`;
}

export function renderKnowledgeCardMarkdown(
  card: ReaderCenterKnowledgeCard,
): string {
  const normalized = normalizeKnowledgeCard(card);
  const lines = [
    "---",
    frontmatterLine("reader-center-card-id", normalized.id),
    frontmatterLine("reader-center-card-type", normalized.cardType),
    frontmatterLine("source-annotations", normalized.sourceAnnotationIds),
    frontmatterLine("source-books", normalized.sourceBookKeys),
    frontmatterLine("tags", normalized.tags),
    frontmatterLine("related-cards", normalized.relatedCardIds),
    frontmatterLine("created", new Date(normalized.createdAt).toISOString()),
    frontmatterLine("updated", new Date(normalized.updatedAt).toISOString()),
    "---",
    "",
    `# ${normalized.title}`,
    "",
    "## 核心知识",
    normalized.statement,
    "",
    "## 我的理解",
    normalized.reflection,
  ];
  if (normalized.aiInsight) {
    lines.push("", "## AI 洞察", normalized.aiInsight);
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function parseFrontmatter(markdown: string): Record<string, unknown> | null {
  if (!markdown.startsWith("---\n")) return null;
  const end = markdown.indexOf("\n---\n", 4);
  if (end < 0) return null;
  const record: Record<string, unknown> = {};
  for (const rawLine of markdown.slice(4, end).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator <= 0) return null;
    const key = line.slice(0, separator).trim();
    const rawValue = line.slice(separator + 1).trim();
    try {
      record[key] = JSON.parse(rawValue);
    } catch {
      return null;
    }
  }
  return record;
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    return null;
  }
  return value as string[];
}

function readSection(markdown: string, heading: string): string | null {
  const marker = `\n## ${heading}\n`;
  const start = markdown.indexOf(marker);
  if (start < 0) return null;
  const contentStart = start + marker.length;
  const next = markdown.indexOf("\n## ", contentStart);
  return markdown.slice(contentStart, next < 0 ? undefined : next).trim();
}

export function parseKnowledgeCardMarkdown(
  markdown: string,
): ReaderCenterKnowledgeCard | null {
  try {
    const frontmatter = parseFrontmatter(markdown);
    if (!frontmatter) return null;
    const id = frontmatter["reader-center-card-id"];
    const cardType = frontmatter["reader-center-card-type"];
    const sourceAnnotationIds = stringArray(frontmatter["source-annotations"]);
    const sourceBookKeys = stringArray(frontmatter["source-books"]);
    const tags = stringArray(frontmatter.tags);
    const relatedCardIds = stringArray(frontmatter["related-cards"]);
    const created = frontmatter.created;
    const updated = frontmatter.updated;
    if (
      typeof id !== "string" ||
      !isKnowledgeCardType(cardType) ||
      !sourceAnnotationIds ||
      !sourceBookKeys ||
      !tags ||
      !relatedCardIds ||
      typeof created !== "string" ||
      typeof updated !== "string"
    ) {
      return null;
    }

    const frontmatterEnd = markdown.indexOf("\n---\n", 4);
    const body = markdown.slice(frontmatterEnd + 5);
    const titleMatch = /^# (.+)$/m.exec(body);
    const statement = readSection(body, "核心知识");
    const reflection = readSection(body, "我的理解");
    if (!titleMatch || statement === null || reflection === null) return null;

    const createdAt = Date.parse(created);
    const updatedAt = Date.parse(updated);
    if (!Number.isFinite(createdAt) || !Number.isFinite(updatedAt)) return null;

    return normalizeKnowledgeCard({
      id,
      title: titleMatch[1],
      statement,
      reflection,
      cardType,
      tags,
      sourceAnnotationIds,
      sourceBookKeys,
      relatedCardIds,
      aiInsight: readSection(body, "AI 洞察") || undefined,
      createdAt,
      updatedAt,
    });
  } catch {
    return null;
  }
}
