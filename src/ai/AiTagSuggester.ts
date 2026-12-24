import { requestUrl } from "obsidian";
import type { ReaderCenterAiTagRequest } from "../runtime/ReaderCenterProtocol";
import {
  recommendAnnotationTags,
  type RecommendationMessage,
  type RecommendationResult,
} from "./AiRecommendationService";
import type {
  KnowledgeTagRegistry,
  RecommendationPolicy,
} from "./RecommendationGovernance";

interface AiTagSuggestionRequest extends ReaderCenterAiTagRequest {
  endpoint: string;
  apiKey: string;
  model: string;
  registry: KnowledgeTagRegistry;
  policy: RecommendationPolicy;
  compatibilityMode: boolean;
}

export async function suggestAnnotationTags(
  request: AiTagSuggestionRequest,
): Promise<RecommendationResult> {
  return recommendAnnotationTags({
    input: request,
    registry: request.registry,
    policy: request.policy,
    compatibilityMode: request.compatibilityMode,
    classify: (_candidates, messages) => requestRecommendations(request, messages),
  });
}

async function requestRecommendations(
  request: AiTagSuggestionRequest,
  messages: RecommendationMessage[],
): Promise<string> {
  const url = new URL(request.endpoint);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/chat/completions`;
  const response = await requestUrl({
    url: url.toString(),
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(request.apiKey ? { Authorization: `Bearer ${request.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: request.model,
      stream: false,
      messages,
    }),
    throw: false,
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`AI 请求失败 (${response.status})`);
  }
  const content = response.json?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("AI 未返回标签");
  }
  return content;
}
