import {parseWeReadRequest,type WeReadRequest} from '../weread/WeReadProtocol';
import {parseReaderStateSave,type ReaderStateSave} from '../import/VaultReaderStateStore';
import {
  parseReaderTtsRuntimeMessage,
  type ReaderTtsHostMessage,
  type ReaderTtsRuntimeMessage,
} from "../tts/TtsProtocol";
import type {
  ReaderPlaybackControlAction,
  ReaderPlaybackLocator,
  ReaderPlaybackState,
  ReaderStopRule,
} from "../playback/ReaderPlaybackCoordinator";

import {parseMetadataSave, type BookMetadataSave} from "../import/VaultBookMetadataStore";

export type ReaderPlaybackEndedReason =
  | "user"
  | "page-end"
  | "chapter-end"
  | "timer"
  | "plugin-unload";

export type ReaderCenterRuntimeMessage =
  | ({type:"reader-center:weread-request";requestId:string}&WeReadRequest)
  | ({type:"reader-center:reader-state-save";requestId:string} & ReaderStateSave)
  | ({type:"reader-center:book-metadata-save";requestId:string} & BookMetadataSave)
  | ReaderTtsRuntimeMessage
  | {
      type: "reader-center:tts-playback-state";
      sessionId: string;
      state: Exclude<ReaderPlaybackState, "idle">;
      bookKey: string;
      bookTitle: string;
      chapterTitle: string;
      locator: ReaderPlaybackLocator | null;
      voiceLabel: string;
      speed: number;
      stopRule: ReaderStopRule;
      startedAt: number;
      updatedAt: number;
    }
  | {
      type: "reader-center:tts-playback-ended";
      sessionId: string;
      reason: ReaderPlaybackEndedReason;
    }
  | { type: "reader-center:navigate-library" }
  | {
      type: "reader-center:open-book-link";
      href: string;
      provenance: "book-content";
    }
  | {
      type: "reader-center:annotation-upsert";
      annotation: ReaderCenterAnnotation;
    }
  | {
      type: "reader-center:annotation-delete";
      id: string;
      bookKey: string;
      bookTitle: string;
    }
  | {
      type: "reader-center:persist-books";
      requestId?: string;
      files: ReaderCenterBookFile[];
    }
  | ({ type: "reader-center:ai-tag-suggest"; requestId: string } &
      ReaderCenterAiTagRequest)
  | ({ type: "reader-center:ai-reading-query"; requestId: string } &
      ReaderCenterAiReadingQuery)
  | { type: "reader-center:ai-reading-status-request"; requestId: string }
  | { type: "reader-center:open-ai-settings"; section?: "weread" | "ai" | "speech" | "advanced" | "general" | "library" }
  | {
      type: "reader-center:suspend-state";
      requestId: string;
      bookKey: string;
      route: string;
      position: Record<string, unknown>;
    }
  | { type: "reader-center:ready" };

export interface ReaderCenterBookFile {
  name: string;
  data: ArrayBuffer;
}

export interface ReaderCenterAiTagRequest {
  bookTitle: string;
  chapter: string;
  quote: string;
  note: string;
  context: string;
  existingTags: string[];
  vaultTags: string[];
}

export interface ReaderCenterAiTagResult {
  tags: string[];
  message?: string;
}

export interface ReaderCenterAiReadingMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ReaderCenterAiReadingQuery {
  purpose?: "book-metadata" | "reading-plan" | "book-classification";
  bookKey: string;
  bookTitle: string;
  chapter: string;
  question: string;
  selectedText: string;
  context: string;
  history: ReaderCenterAiReadingMessage[];
}

export interface ReaderCenterAnnotation {
  id: string;
  bookKey: string;
  bookTitle: string;
  bookAuthor: string;
  bookPublisher: string;
  bookDescription: string;
  bookFormat: string;
  chapter: string;
  chapterIndex: number;
  quote: string;
  note: string;
  percentage: string;
  color: string;
  tags: string[];
  cfi: string;
  range: string;
  createdAt: number;
  updatedAt: number;
  source?: "local" | "weread";
  sourceUrl?: string;
}

export type ReaderCenterHostMessage =
  | ReaderTtsHostMessage
  | {
      type: "reader-center:tts-control";
      sessionId: string;
      action: ReaderPlaybackControlAction;
    }
  | {
      type: "reader-center:viewport-insets";
      bottom: number;
    }
  | {
      type: "reader-center:open-annotation";
      bookKey: string;
      annotationId: string;
    }
  | {
      type: "reader-center:prepare-suspend";
      requestId: string;
    }
  | {
      type: "reader-center:ai-reading-status";
      requestId: string;
      configured: boolean;
    }
  | {
      type: "reader-center:ai-reading-result";
      requestId: string;
      answer?: string;
      error?: string;
    };

export function normalizeBookLink(href: string): string | null {
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function boundedString(value: unknown, maximumLength: number): value is string {
  return typeof value === "string" && value.length <= maximumLength;
}

function boundedStrings(
  value: unknown,
  maximumItems: number,
  maximumLength: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maximumItems &&
    value.every((item) => boundedString(item, maximumLength))
  );
}

function parseAiReadingHistory(
  value: unknown,
): ReaderCenterAiReadingMessage[] | null {
  if (!Array.isArray(value) || value.length > 20) return null;
  const history: ReaderCenterAiReadingMessage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    if (
      (record.role !== "user" && record.role !== "assistant") ||
      !boundedString(record.content, 8_000)
    ) {
      return null;
    }
    history.push({
      role: record.role,
      content: record.content,
    });
  }
  return history;
}

const PLAYBACK_STATES = new Set<Exclude<ReaderPlaybackState, "idle">>([
  "playing",
  "paused",
  "recovering",
  "error",
]);

const PLAYBACK_ENDED_REASONS = new Set<ReaderPlaybackEndedReason>([
  "user",
  "page-end",
  "chapter-end",
  "timer",
  "plugin-unload",
]);

function parsePlaybackLocator(
  value: unknown,
  expectedBookKey: string,
): ReaderPlaybackLocator | null | undefined {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const locator = value as Record<string, unknown>;
  const chapterIndex = locator.chapterIndex;
  const logicalPage = locator.logicalPage;
  const route = locator.route;
  if (
    !boundedString(locator.bookKey, 300) ||
    locator.bookKey !== expectedBookKey ||
    !boundedString(locator.chapterTitle, 1_000) ||
    !Number.isInteger(locator.segmentIndex) ||
    (locator.segmentIndex as number) < 0 ||
    !Number.isInteger(locator.segmentCount) ||
    (locator.segmentCount as number) <= 0 ||
    (locator.segmentIndex as number) >= (locator.segmentCount as number) ||
    !boundedString(locator.textAnchor, 2_000) ||
    !((chapterIndex === null) ||
      (Number.isInteger(chapterIndex) &&
        (chapterIndex as number) >= 0 &&
        (chapterIndex as number) <= 1_000_000)) ||
    !((logicalPage === null) ||
      (Number.isInteger(logicalPage) &&
        (logicalPage as number) >= 1 &&
        (logicalPage as number) <= 100_000_000)) ||
    !((route === null) ||
      (boundedString(route, 2_000) && route.startsWith("#/")))
  ) {
    return undefined;
  }
  return {
    bookKey: locator.bookKey,
    chapterIndex: chapterIndex as number | null,
    chapterTitle: locator.chapterTitle,
    logicalPage: logicalPage as number | null,
    route: route as string | null,
    segmentIndex: locator.segmentIndex as number,
    segmentCount: locator.segmentCount as number,
    textAnchor: locator.textAnchor,
  };
}

function parseStopRule(value: unknown): ReaderStopRule | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const rule = value as Record<string, unknown>;
  if (rule.type === "continuous") return { type: "continuous" };
  if (rule.type === "page-group") return { type: "page-group" };
  if (rule.type === "chapter") return { type: "chapter" };
  if (
    rule.type === "timer" &&
    (rule.minutes === 15 || rule.minutes === 30 || rule.minutes === 60 || rule.minutes === 90) &&
    Number.isSafeInteger(rule.deadline) &&
    (rule.deadline as number) >= 0
  ) {
    return {
      type: "timer",
      minutes: rule.minutes,
      deadline: rule.deadline as number,
    };
  }
  return null;
}

function parseSuspendPosition(
  value: unknown,
): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  try {
    const serialized = JSON.stringify(value);
    if (!serialized || serialized.length > 20_000) {
      return null;
    }
    const position = JSON.parse(serialized) as unknown;
    return position && typeof position === "object" && !Array.isArray(position)
      ? (position as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function parseAnnotation(value: unknown): ReaderCenterAnnotation | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const annotation = value as Record<string, unknown>;
  if (
    !boundedString(annotation.id, 200) ||
    annotation.id.length === 0 ||
    !boundedString(annotation.bookKey, 300) ||
    annotation.bookKey.length === 0 ||
    !boundedString(annotation.bookTitle, 300) ||
    annotation.bookTitle.length === 0 ||
    !boundedString(annotation.bookAuthor, 300) ||
    !boundedString(annotation.bookPublisher, 300) ||
    !boundedString(annotation.bookDescription, 5_000) ||
    !boundedString(annotation.bookFormat, 300) ||
    !boundedString(annotation.chapter, 1_000) ||
    !Number.isInteger(annotation.chapterIndex) ||
    (annotation.chapterIndex as number) < 0 ||
    (annotation.chapterIndex as number) > 1_000_000 ||
    !boundedString(annotation.quote, 20_000) ||
    !boundedString(annotation.note, 50_000) ||
    !boundedString(annotation.percentage, 100) ||
    !boundedString(annotation.color, 100) ||
    !Array.isArray(annotation.tags) ||
    annotation.tags.length > 50 ||
    !annotation.tags.every((tag) => boundedString(tag, 100)) ||
    !boundedString(annotation.cfi, 20_000) ||
    !boundedString(annotation.range, 20_000) ||
    typeof annotation.createdAt !== "number" ||
    !Number.isSafeInteger(annotation.createdAt) ||
    annotation.createdAt < 0 ||
    typeof annotation.updatedAt !== "number" ||
    !Number.isSafeInteger(annotation.updatedAt) ||
    annotation.updatedAt < 0 ||
    annotation.updatedAt > Number.MAX_SAFE_INTEGER ||
    (annotation.source !== undefined &&
      annotation.source !== "local" &&
      annotation.source !== "weread") ||
    (annotation.sourceUrl !== undefined &&
      !boundedString(annotation.sourceUrl, 2_000))
  ) {
    return null;
  }
  return {
    id: annotation.id,
    bookKey: annotation.bookKey,
    bookTitle: annotation.bookTitle,
    bookAuthor: annotation.bookAuthor,
    bookPublisher: annotation.bookPublisher,
    bookDescription: annotation.bookDescription,
    bookFormat: annotation.bookFormat,
    chapter: annotation.chapter,
    chapterIndex: annotation.chapterIndex as number,
    quote: annotation.quote,
    note: annotation.note,
    percentage: annotation.percentage,
    color: annotation.color,
    tags: [...annotation.tags] as string[],
    cfi: annotation.cfi,
    range: annotation.range,
    createdAt: annotation.createdAt,
    updatedAt: annotation.updatedAt,
    ...(annotation.source === undefined
      ? {}
      : { source: annotation.source as "local" | "weread" }),
    ...(annotation.sourceUrl === undefined
      ? {}
      : { sourceUrl: annotation.sourceUrl as string }),
  };
}

export function parseRuntimeMessage(
  value: unknown,
): ReaderCenterRuntimeMessage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    !Object.prototype.hasOwnProperty.call(record, "type") ||
    typeof record.type !== "string"
  ) {
    return null;
  }

  const ttsMessage = parseReaderTtsRuntimeMessage(value);
  if (ttsMessage) return ttsMessage;

  switch (record.type) {
    case "reader-center:reader-state-save": {
      const request=parseReaderStateSave(record);
      return request && boundedString(record.requestId,120) && record.requestId.length>0 ? {type:record.type,requestId:record.requestId,...request}:null;
    }
    case "reader-center:book-metadata-save": {
      const request=parseMetadataSave(record);
      return request && boundedString(record.requestId,120) && record.requestId.length>0 ? {type:record.type,requestId:record.requestId,...request}:null;
    }
    case "reader-center:tts-playback-state": {
      const state = record.state as Exclude<ReaderPlaybackState, "idle">;
      const stopRule = parseStopRule(record.stopRule);
      const locator =
        typeof record.bookKey === "string"
          ? parsePlaybackLocator(record.locator, record.bookKey)
          : undefined;
      if (
        !boundedString(record.sessionId, 200) ||
        record.sessionId.length === 0 ||
        !PLAYBACK_STATES.has(state) ||
        !boundedString(record.bookKey, 300) ||
        record.bookKey.length === 0 ||
        !boundedString(record.bookTitle, 300) ||
        record.bookTitle.length === 0 ||
        !boundedString(record.chapterTitle, 1_000) ||
        locator === undefined ||
        !boundedString(record.voiceLabel, 300) ||
        record.voiceLabel.length === 0 ||
        typeof record.speed !== "number" ||
        !Number.isFinite(record.speed) ||
        record.speed < 0.25 ||
        record.speed > 4 ||
        !stopRule ||
        !Number.isSafeInteger(record.startedAt) ||
        (record.startedAt as number) < 0 ||
        !Number.isSafeInteger(record.updatedAt) ||
        (record.updatedAt as number) < (record.startedAt as number)
      ) {
        return null;
      }
      return {
        type: "reader-center:tts-playback-state",
        sessionId: record.sessionId,
        state,
        bookKey: record.bookKey,
        bookTitle: record.bookTitle,
        chapterTitle: record.chapterTitle,
        locator,
        voiceLabel: record.voiceLabel,
        speed: record.speed,
        stopRule,
        startedAt: record.startedAt as number,
        updatedAt: record.updatedAt as number,
      };
    }
    case "reader-center:tts-playback-ended": {
      const reason = record.reason as ReaderPlaybackEndedReason;
      return boundedString(record.sessionId, 200) &&
        record.sessionId.length > 0 &&
        PLAYBACK_ENDED_REASONS.has(reason)
        ? {
            type: "reader-center:tts-playback-ended",
            sessionId: record.sessionId,
            reason,
          }
        : null;
    }
    case "reader-center:navigate-library":
      return { type: "reader-center:navigate-library" };
    case "reader-center:ready":
      return { type: "reader-center:ready" };
    case "reader-center:suspend-state": {
      const position = parseSuspendPosition(record.position);
      if (
        !boundedString(record.requestId, 100) ||
        record.requestId.length === 0 ||
        !boundedString(record.bookKey, 300) ||
        record.bookKey.length === 0 ||
        !boundedString(record.route, 2_000) ||
        !record.route.startsWith("#/") ||
        !position
      ) {
        return null;
      }
      return {
        type: "reader-center:suspend-state",
        requestId: record.requestId,
        bookKey: record.bookKey,
        route: record.route,
        position,
      };
    }
    case "reader-center:persist-books": {
      if (
        !Array.isArray(record.files) ||
        record.files.length === 0 ||
        record.files.length > 32
      ) {
        return null;
      }
      let totalBytes = 0;
      const files: ReaderCenterBookFile[] = [];
      for (const value of record.files) {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          return null;
        }
        const file = value as Record<string, unknown>;
        if (
          !boundedString(file.name, 512) ||
          file.name.length === 0 ||
          !(file.data instanceof ArrayBuffer)
        ) {
          return null;
        }
        totalBytes += file.data.byteLength;
        if (totalBytes > 128 * 1024 * 1024) {
          return null;
        }
        files.push({ name: file.name, data: file.data });
      }
      if(record.requestId!==undefined && (!boundedString(record.requestId,100)||!record.requestId.length))return null;
      return { type: "reader-center:persist-books", files, ...(record.requestId===undefined?{}:{requestId:record.requestId as string}) };
    }
    case "reader-center:ai-reading-status-request":
      return boundedString(record.requestId, 100) && record.requestId.length > 0
        ? {
            type: "reader-center:ai-reading-status-request",
            requestId: record.requestId,
          }
        : null;
    case "reader-center:weread-request":
      return parseWeReadRequest(record);
    case "reader-center:open-ai-settings":
      if (record.section !== undefined && (typeof record.section !== "string" || !["weread", "ai", "speech", "advanced", "general", "library"].includes(record.section))) return null;
      return record.section === undefined
        ? { type: "reader-center:open-ai-settings" }
        : { type: "reader-center:open-ai-settings", section: record.section as "weread" | "ai" | "speech" | "advanced" | "general" | "library" };
    case "reader-center:ai-reading-query": {
      const history = parseAiReadingHistory(record.history);
      if (record.purpose !== undefined && record.purpose !== "book-metadata" && record.purpose !== "reading-plan" && record.purpose !== "book-classification") return null;
      if (
        !boundedString(record.requestId, 100) ||
        record.requestId.length === 0 ||
        !boundedString(record.bookKey, 300) ||
        record.bookKey.length === 0 ||
        !boundedString(record.bookTitle, 300) ||
        !boundedString(record.chapter, 1_000) ||
        !boundedString(record.question, 4_000) ||
        record.question.trim().length === 0 ||
        !boundedString(record.selectedText, 12_000) ||
        !boundedString(record.context, 40_000) ||
        !history
      ) {
        return null;
      }
      return {
        type: "reader-center:ai-reading-query",
        ...(record.purpose === "book-metadata" || record.purpose === "reading-plan" || record.purpose === "book-classification" ? {purpose:record.purpose} : {}),
        requestId: record.requestId,
        bookKey: record.bookKey,
        bookTitle: record.bookTitle,
        chapter: record.chapter,
        question: record.question,
        selectedText: record.selectedText,
        context: record.context,
        history,
      };
    }
    case "reader-center:ai-tag-suggest": {
      if (
        !boundedString(record.requestId, 100) ||
        record.requestId.length === 0 ||
        !boundedString(record.bookTitle, 300) ||
        !boundedString(record.chapter, 1_000) ||
        !boundedString(record.quote, 20_000) ||
        !boundedString(record.note, 10_000) ||
        !boundedString(record.context, 5_000) ||
        !boundedStrings(record.existingTags, 20, 100) ||
        !boundedStrings(record.vaultTags, 2_000, 100)
      ) {
        return null;
      }
      return {
        type: "reader-center:ai-tag-suggest",
        requestId: record.requestId,
        bookTitle: record.bookTitle,
        chapter: record.chapter,
        quote: record.quote,
        note: record.note,
        context: record.context,
        existingTags: record.existingTags,
        vaultTags: record.vaultTags,
      };
    }
    case "reader-center:annotation-upsert": {
      const annotation = parseAnnotation(record.annotation);
      return annotation
        ? { type: "reader-center:annotation-upsert", annotation }
        : null;
    }
    case "reader-center:annotation-delete":
      return boundedString(record.id, 200) &&
        record.id.length > 0 &&
        boundedString(record.bookKey, 300) &&
        record.bookKey.length > 0 &&
        boundedString(record.bookTitle, 300) &&
        record.bookTitle.length > 0
        ? {
            type: "reader-center:annotation-delete",
            id: record.id,
            bookKey: record.bookKey,
            bookTitle: record.bookTitle,
          }
        : null;
    case "reader-center:open-book-link": {
      if (
        record.provenance !== "book-content" ||
        typeof record.href !== "string"
      ) {
        return null;
      }
      const href = normalizeBookLink(record.href);
      return href
        ? {
            type: "reader-center:open-book-link",
            href,
            provenance: "book-content",
          }
        : null;
    }
    default:
      return null;
  }
}
