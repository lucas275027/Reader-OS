export interface ReaderCenterSelectionKnowledgeCardInput {
  text: string;
  bookKey?: string;
  bookTitle?: string;
  chapter?: string;
}

interface KnowledgeCardWriteResult {
  type: "reader-center:knowledge-card-write-result";
  requestId: string;
  cardId: string;
  ok: boolean;
  error?: string;
}

const requestToken = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export async function createKnowledgeCardFromSelection(
  input: ReaderCenterSelectionKnowledgeCardInput
): Promise<string> {
  const text = input.text.trim();
  if (!text) throw new Error("请选择要制成知识卡的文字");
  if (window.parent === window) {
    throw new Error("知识卡需要在 Reader OS 中使用");
  }

  const parentWindow = window.parent;
  const now = Date.now();
  const requestId = requestToken("selection-card");
  const cardId = requestToken("reader-card");
  const bookTitle = (input.bookTitle || "").trim();
  const chapter = (input.chapter || "").trim();
  const title = (
    chapter
      ? `${bookTitle ? `《${bookTitle}》 · ` : ""}${chapter}`
      : bookTitle || text.slice(0, 48)
  )
    .trim()
    .slice(0, 160);

  return new Promise<string>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      if (timer) clearTimeout(timer);
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as KnowledgeCardWriteResult | undefined;
      if (
        event.source !== parentWindow ||
        !data ||
        data.type !== "reader-center:knowledge-card-write-result" ||
        data.requestId !== requestId
      ) {
        return;
      }
      cleanup();
      if (!data.ok) {
        reject(new Error(data.error || "知识卡保存失败"));
        return;
      }
      resolve(data.cardId || cardId);
    };

    window.addEventListener("message", onMessage);
    timer = setTimeout(() => {
      cleanup();
      reject(new Error("知识卡保存超时，请重试"));
    }, 8000);

    parentWindow.postMessage(
      {
        type: "reader-center:knowledge-card-upsert",
        requestId,
        card: {
          id: cardId,
          title: title || "阅读摘录",
          statement: text,
          reflection: "",
          cardType: "quote",
          tags: ["摘录"],
          sourceAnnotationIds: [],
          sourceBookKeys: input.bookKey ? [input.bookKey] : [],
          relatedCardIds: [],
          createdAt: now,
          updatedAt: now,
        },
      },
      "*"
    );
  });
}
