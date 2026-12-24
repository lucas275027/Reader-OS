import type { KnowledgeCardSuggestion } from "../ai/AiKnowledgeCardSuggester";
import {
  isKnowledgeCardType,
  normalizeKnowledgeCard,
  type ReaderCenterKnowledgeCard,
} from "./KnowledgeCardModels";
import type { KnowledgeSourceAnnotation } from "./KnowledgeSourceMarkdown";

export type KnowledgeCardRuntimeMessage =
  | { type: "reader-center:knowledge-card-list-request"; requestId: string }
  | {
      type: "reader-center:knowledge-card-get-request";
      requestId: string;
      cardId: string;
    }
  | {
      type: "reader-center:knowledge-card-upsert";
      requestId: string;
      card: ReaderCenterKnowledgeCard;
    }
  | {
      type: "reader-center:knowledge-card-delete";
      requestId: string;
      cardId: string;
    }
  | {
      type: "reader-center:knowledge-source-request";
      requestId: string;
      annotationIds: string[];
    }
  | {
      type: "reader-center:knowledge-card-suggest";
      requestId: string;
      annotationIds: string[];
      existingTags: string[];
    };

export type KnowledgeCardHostMessage =
  | {
      type: "reader-center:knowledge-card-list-result";
      requestId: string;
      cards: ReaderCenterKnowledgeCard[];
      malformedCount: number;
      duplicateIds: string[];
    }
  | {
      type: "reader-center:knowledge-card-get-result";
      requestId: string;
      card?: ReaderCenterKnowledgeCard;
      error?: string;
    }
  | {
      type: "reader-center:knowledge-card-write-result";
      requestId: string;
      cardId: string;
      ok: boolean;
      error?: string;
    }
  | {
      type: "reader-center:knowledge-source-result";
      requestId: string;
      annotations: KnowledgeSourceAnnotation[];
      missingIds: string[];
    }
  | {
      type: "reader-center:knowledge-card-suggestion";
      requestId: string;
      suggestion?: KnowledgeCardSuggestion;
      error?: string;
    };

function boundedString(
  value: unknown,
  maximumLength: number,
  requireNonBlank = false,
): value is string {
  return (
    typeof value === "string" &&
    value.length <= maximumLength &&
    (!requireNonBlank || value.trim().length > 0)
  );
}

function boundedStrings(
  value: unknown,
  maximumItems: number,
  maximumLength: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maximumItems &&
    value.every((item) => boundedString(item, maximumLength, true))
  );
}

function parseCard(value: unknown): ReaderCenterKnowledgeCard | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const card = value as Record<string, unknown>;
  if (
    !boundedString(card.id, 160, true) ||
    !boundedString(card.title, 160, true) ||
    !boundedString(card.statement, 8_000, true) ||
    !boundedString(card.reflection, 8_000) ||
    !isKnowledgeCardType(card.cardType) ||
    !boundedStrings(card.tags, 32, 96) ||
    !boundedStrings(card.sourceAnnotationIds, 128, 200) ||
    !boundedStrings(card.sourceBookKeys, 64, 300) ||
    !boundedStrings(card.relatedCardIds, 128, 160) ||
    (card.aiInsight !== undefined && !boundedString(card.aiInsight, 8_000)) ||
    !Number.isSafeInteger(card.createdAt) ||
    (card.createdAt as number) < 0 ||
    !Number.isSafeInteger(card.updatedAt) ||
    (card.updatedAt as number) < (card.createdAt as number)
  ) {
    return null;
  }

  try {
    return normalizeKnowledgeCard({
      id: card.id,
      title: card.title,
      statement: card.statement,
      reflection: card.reflection,
      cardType: card.cardType,
      tags: [...card.tags],
      sourceAnnotationIds: [...card.sourceAnnotationIds],
      sourceBookKeys: [...card.sourceBookKeys],
      relatedCardIds: [...card.relatedCardIds],
      ...(card.aiInsight === undefined ? {} : { aiInsight: card.aiInsight }),
      createdAt: card.createdAt as number,
      updatedAt: card.updatedAt as number,
    });
  } catch {
    return null;
  }
}

export function parseKnowledgeCardRuntimeMessage(
  value: unknown,
): KnowledgeCardRuntimeMessage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!boundedString(record.type, 100, true)) return null;

  const requestId = boundedString(record.requestId, 100, true)
    ? record.requestId
    : null;
  if (!requestId) return null;

  switch (record.type) {
    case "reader-center:knowledge-card-list-request":
      return { type: record.type, requestId };
    case "reader-center:knowledge-card-get-request":
    case "reader-center:knowledge-card-delete": {
      if (!boundedString(record.cardId, 160, true)) return null;
      return { type: record.type, requestId, cardId: record.cardId };
    }
    case "reader-center:knowledge-card-upsert": {
      const card = parseCard(record.card);
      return card ? { type: record.type, requestId, card } : null;
    }
    case "reader-center:knowledge-source-request": {
      if (!boundedStrings(record.annotationIds, 128, 200)) return null;
      return {
        type: record.type,
        requestId,
        annotationIds: [...record.annotationIds],
      };
    }
    case "reader-center:knowledge-card-suggest": {
      if (
        !boundedStrings(record.annotationIds, 128, 200) ||
        record.annotationIds.length === 0 ||
        !boundedStrings(record.existingTags, 128, 96)
      ) {
        return null;
      }
      return {
        type: record.type,
        requestId,
        annotationIds: [...record.annotationIds],
        existingTags: [...record.existingTags],
      };
    }
    default:
      return null;
  }
}
