import { requestUrl } from "obsidian";
import type { ReaderCenterAnnotation } from "../runtime/ReaderCenterProtocol";
import {
  isKnowledgeCardType,
  type KnowledgeCardType,
} from "../knowledge/KnowledgeCardModels";
import type {
  AiReaderHttpRequest,
  AiReaderHttpResponse,
  AiReaderMessage,
} from "./AiReaderService";

export interface KnowledgeCardSuggestionInput {
  annotations: Array<
    Pick<
      ReaderCenterAnnotation,
      "id" | "bookTitle" | "chapter" | "quote" | "note" | "tags"
    >
  >;
  existingTags: string[];
}

export interface KnowledgeCardSuggestion {
  title: string;
  statement: string;
  cardType: KnowledgeCardType;
  tags: string[];
  aiInsight?: string;
}

type RequestLike = (
  request: AiReaderHttpRequest,
) => Promise<AiReaderHttpResponse>;

const MAX_SOURCES = 128;
const MAX_TITLE_LENGTH = 160;
const MAX_BODY_LENGTH = 8_000;
const MAX_SUGGESTED_TAGS = 8;
const MAX_TAG_LENGTH = 96;
const MAX_SOURCE_FIELD_LENGTH = 8_000;
const MAX_EXISTING_TAGS = 128;

const ALLOWED_OUTPUT_FIELDS = new Set([
  "title",
  "statement",
  "cardType",
  "tags",
  "aiInsight",
]);

const SYSTEM_PROMPT = `你是 Lucas Reader OS 的“AI 知识卡建议”助手。\n\n你的任务是仅依据用户选中的来源摘录，提出一个可编辑的知识卡草稿建议；不得把外部常识、推测或未提供的内容伪装成来源事实。\n\n只输出 JSON 对象，并且只能包含以下字段：title、statement、cardType、tags，以及可选的 aiInsight。\n\ncardType 只能是 concept、viewpoint、method、model、case、data、quote、question 之一。tags 最多建议 8 个。\n\nreflection 属于用户自己的理解与思考，必须由用户填写或编辑，因此不得输出 reflection 字段。\n\n不得编造逐字引文，也不得输出 quote 字段。statement 应当是对来源内容的可复用提炼，而不是伪造的原文引用。\n\n不得保存知识卡、不得创建关联关系、不得替用户执行任何后续动作。材料不足时仍只能基于现有来源保守提炼。`;

function boundedText(value: unknown, label: string, maximum: number): string {
  if (typeof value !== "string") {
    throw new Error(`AI 知识卡建议字段 ${label} 格式无效`);
  }
  const text = value.trim().slice(0, maximum);
  if (!text) {
    throw new Error(`AI 知识卡建议字段 ${label} 不能为空`);
  }
  return text;
}

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((tag) => typeof tag === "string")) {
    throw new Error("AI 知识卡建议字段 tags 格式无效");
  }
  return [
    ...new Set(
      value
        .map((tag) => tag.trim().slice(0, MAX_TAG_LENGTH))
        .filter(Boolean),
    ),
  ].slice(0, MAX_SUGGESTED_TAGS);
}

function parseSuggestion(content: string): KnowledgeCardSuggestion {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new Error("AI 知识卡建议返回的 JSON 格式无效");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI 知识卡建议返回的 JSON 格式无效");
  }

  const record = raw as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key === "reflection" || key === "quote") {
      throw new Error(`AI 知识卡建议不得输出 ${key} 字段`);
    }
    if (!ALLOWED_OUTPUT_FIELDS.has(key)) {
      throw new Error(`AI 知识卡建议包含不支持的字段：${key}`);
    }
  }

  if (!isKnowledgeCardType(record.cardType)) {
    throw new Error("AI 知识卡建议返回了不支持的卡片类型");
  }

  const suggestion: KnowledgeCardSuggestion = {
    title: boundedText(record.title, "title", MAX_TITLE_LENGTH),
    statement: boundedText(record.statement, "statement", MAX_BODY_LENGTH),
    cardType: record.cardType,
    tags: normalizeTags(record.tags),
  };

  if (record.aiInsight !== undefined && record.aiInsight !== null) {
    if (typeof record.aiInsight !== "string") {
      throw new Error("AI 知识卡建议字段 aiInsight 格式无效");
    }
    const aiInsight = record.aiInsight.trim().slice(0, MAX_BODY_LENGTH);
    if (aiInsight) suggestion.aiInsight = aiInsight;
  }

  return suggestion;
}

export function buildKnowledgeCardSuggestionMessages(
  input: KnowledgeCardSuggestionInput,
): AiReaderMessage[] {
  const annotations = input.annotations.slice(0, MAX_SOURCES);
  const sourceText = annotations
    .map((annotation, index) => {
      const tags = annotation.tags
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 32)
        .join("、");
      return [
        `来源 ${index + 1}`,
        `ID：${annotation.id.slice(0, 200)}`,
        `书名：${annotation.bookTitle.slice(0, 500) || "未知"}`,
        `章节：${annotation.chapter.slice(0, 500) || "未知"}`,
        `摘录：${annotation.quote.slice(0, MAX_SOURCE_FIELD_LENGTH)}`,
        annotation.note
          ? `用户笔记：${annotation.note.slice(0, MAX_SOURCE_FIELD_LENGTH)}`
          : "",
        tags ? `标签：${tags}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");

  const existingTags = [
    ...new Set(
      input.existingTags
        .map((tag) => tag.trim().slice(0, MAX_TAG_LENGTH))
        .filter(Boolean),
    ),
  ]
    .slice(0, MAX_EXISTING_TAGS)
    .join("、");

  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        "请基于以下真实来源摘录提出一张知识卡建议。",
        sourceText,
        `现有标签：${existingTags || "无"}`,
      ].join("\n\n"),
    },
  ];
}

export async function suggestKnowledgeCard(options: {
  input: KnowledgeCardSuggestionInput;
  endpoint: string;
  model: string;
  apiKey: string;
  request?: RequestLike;
}): Promise<KnowledgeCardSuggestion> {
  if (options.input.annotations.length === 0) {
    throw new Error("至少需要一条来源摘录才能生成知识卡建议");
  }
  const model = options.model.trim();
  if (!model) {
    throw new Error("尚未配置 AI问书模型");
  }

  const url = new URL(options.endpoint);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/chat/completions`;
  const request: RequestLike =
    options.request ??
    (async (payload) => {
      const response = await requestUrl(payload);
      return {
        status: response.status,
        json: response.json,
        text: response.text,
      };
    });

  const response = await request({
    url: url.toString(),
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model,
      stream: false,
      messages: buildKnowledgeCardSuggestionMessages(options.input),
    }),
    throw: false,
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`AI 知识卡建议请求失败 (${response.status})`);
  }

  const json = response.json as
    | { choices?: Array<{ message?: { content?: unknown } }> }
    | undefined;
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("AI 知识卡建议未返回内容");
  }

  return parseSuggestion(content.trim());
}
