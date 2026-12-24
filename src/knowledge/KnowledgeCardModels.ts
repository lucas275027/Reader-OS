export const KNOWLEDGE_CARD_TYPES = [
  "concept",
  "viewpoint",
  "method",
  "model",
  "case",
  "data",
  "quote",
  "question",
] as const;

export type KnowledgeCardType = (typeof KNOWLEDGE_CARD_TYPES)[number];

export interface ReaderCenterKnowledgeCard {
  id: string;
  title: string;
  statement: string;
  reflection: string;
  cardType: KnowledgeCardType;
  tags: string[];
  sourceAnnotationIds: string[];
  sourceBookKeys: string[];
  relatedCardIds: string[];
  aiInsight?: string;
  createdAt: number;
  updatedAt: number;
}

const MAX_ID_LENGTH = 160;
const MAX_TITLE_LENGTH = 160;
const MAX_BODY_LENGTH = 8_000;
const MAX_TAGS = 32;
const MAX_TAG_LENGTH = 96;
const MAX_SOURCE_ANNOTATIONS = 128;
const MAX_SOURCE_ANNOTATION_ID_LENGTH = 200;
const MAX_SOURCE_BOOKS = 64;
const MAX_SOURCE_BOOK_KEY_LENGTH = 300;
const MAX_RELATED_CARDS = 128;

function boundedTimestamp(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a finite non-negative timestamp`);
  }
  return Math.floor(value);
}

function uniqueStrings(
  values: string[],
  maximumItems: number,
  maximumLength: number,
): string[] {
  return [
    ...new Set(
      values
        .map((value) => value.trim().slice(0, maximumLength))
        .filter(Boolean),
    ),
  ].slice(0, maximumItems);
}

export function isKnowledgeCardType(value: unknown): value is KnowledgeCardType {
  return (
    typeof value === "string" &&
    (KNOWLEDGE_CARD_TYPES as readonly string[]).includes(value)
  );
}

export function normalizeKnowledgeCard(
  input: ReaderCenterKnowledgeCard,
): ReaderCenterKnowledgeCard {
  const id = input.id.trim().slice(0, MAX_ID_LENGTH);
  if (!id) throw new Error("Knowledge Card id is required");
  if (!isKnowledgeCardType(input.cardType)) {
    throw new Error("Unsupported Knowledge Card type");
  }

  const title = input.title.trim().slice(0, MAX_TITLE_LENGTH);
  const statement = input.statement.trim().slice(0, MAX_BODY_LENGTH);
  if (!title) throw new Error("Knowledge Card title is required");
  if (!statement) throw new Error("Knowledge Card statement is required");

  const createdAt = boundedTimestamp(input.createdAt, "Knowledge Card createdAt");
  const updatedAt = boundedTimestamp(input.updatedAt, "Knowledge Card updatedAt");
  if (updatedAt < createdAt) {
    throw new Error("Knowledge Card updatedAt cannot be earlier than createdAt");
  }

  return {
    id,
    title,
    statement,
    reflection: input.reflection.trim().slice(0, MAX_BODY_LENGTH),
    cardType: input.cardType,
    tags: uniqueStrings(input.tags, MAX_TAGS, MAX_TAG_LENGTH),
    sourceAnnotationIds: uniqueStrings(
      input.sourceAnnotationIds,
      MAX_SOURCE_ANNOTATIONS,
      MAX_SOURCE_ANNOTATION_ID_LENGTH,
    ),
    sourceBookKeys: uniqueStrings(
      input.sourceBookKeys,
      MAX_SOURCE_BOOKS,
      MAX_SOURCE_BOOK_KEY_LENGTH,
    ),
    relatedCardIds: uniqueStrings(
      input.relatedCardIds,
      MAX_RELATED_CARDS,
      MAX_ID_LENGTH,
    ).filter((relatedId) => relatedId !== id),
    aiInsight: input.aiInsight?.trim().slice(0, MAX_BODY_LENGTH) || undefined,
    createdAt,
    updatedAt,
  };
}
