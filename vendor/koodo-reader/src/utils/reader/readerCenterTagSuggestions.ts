const cleanTag = (value: unknown) =>
  String(value || "")
    .trim()
    .replace(/^[-*#\s]+/, "")
    .replace(/["'`]/g, "")
    .trim()
    .slice(0, 20);

export interface TagSuggestionResult {
  tags: string[];
  message?: string;
}

export const normalizeTagSuggestionResult = (
  result: TagSuggestionResult,
  selected: string[] = []
) => {
  const excluded = new Set(selected.map(cleanTag));
  const tags = [...new Set((result.tags || []).map(cleanTag).filter(Boolean))]
    .filter((tag) => !excluded.has(tag))
    .slice(0, 3);
  return { tags, message: result.message || "" };
};

export const requestTagSuggestions = (request: {
  bookTitle: string;
  chapter: string;
  quote: string;
  note: string;
  context: string;
  existingTags: string[];
  vaultTags: string[];
}) =>
  new Promise<TagSuggestionResult>((resolve, reject) => {
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      reject(new Error("AI 标签推荐超时"));
    }, 30_000);
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (
        event.source !== window.parent ||
        data?.type !== "reader-center:ai-tag-result" ||
        data.requestId !== requestId
      ) {
        return;
      }
      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      if (typeof data.error === "string") reject(new Error(data.error));
      else if (
        Array.isArray(data.tags) &&
        data.tags.every((tag: unknown) => typeof tag === "string")
      ) {
        resolve({
          tags: data.tags,
          message: typeof data.message === "string" ? data.message : "",
        });
      }
      else reject(new Error("AI 未返回标签"));
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage(
      { type: "reader-center:ai-tag-suggest", requestId, ...request },
      "*"
    );
  });
