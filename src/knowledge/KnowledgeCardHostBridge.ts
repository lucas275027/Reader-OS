import type {
  KnowledgeCardSuggestion,
  KnowledgeCardSuggestionInput,
} from "../ai/AiKnowledgeCardSuggester";
import type { ReaderCenterKnowledgeCard } from "./KnowledgeCardModels";
import type { KnowledgeSourceAnnotation } from "./KnowledgeSourceMarkdown";
import {
  parseKnowledgeCardRuntimeMessage,
  type KnowledgeCardHostMessage,
} from "./KnowledgeCardProtocol";

export interface KnowledgeCardStoreLike {
  list(): Promise<ReaderCenterKnowledgeCard[]>;
  get(id: string): Promise<ReaderCenterKnowledgeCard | null>;
  upsert(card: ReaderCenterKnowledgeCard): Promise<void>;
  delete(id: string): Promise<void>;
  diagnostics(): { malformed: number; duplicateIds: string[] };
}

export interface KnowledgeCardHostBridgeOptions {
  runtimeOrigin: string;
  getFrame: () => HTMLIFrameElement | null;
  store: KnowledgeCardStoreLike;
  sourceLookup?: (annotationIds: string[]) => Promise<{
    annotations: KnowledgeSourceAnnotation[];
    missingIds: string[];
  }>;
  suggestKnowledgeCard?: (
    input: KnowledgeCardSuggestionInput,
  ) => Promise<KnowledgeCardSuggestion>;
}

function errorText(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 1_000);
}

function suggestionAnnotations(
  annotations: KnowledgeSourceAnnotation[],
): KnowledgeCardSuggestionInput["annotations"] {
  return annotations.map((annotation) => ({
    id: annotation.id,
    bookTitle: annotation.bookTitle,
    chapter: annotation.chapter,
    quote: annotation.quote,
    note: annotation.note,
    tags: [...annotation.tags],
  }));
}

export class KnowledgeCardHostBridge {
  private disposed = false;

  constructor(private readonly options: KnowledgeCardHostBridgeOptions) {}

  handleRuntimeMessage(event: MessageEvent): boolean {
    if (this.disposed || event.origin !== this.options.runtimeOrigin) return false;
    const frame = this.options.getFrame();
    if (!frame || event.source !== frame.contentWindow) return false;
    const message = parseKnowledgeCardRuntimeMessage(event.data);
    if (!message) return false;

    switch (message.type) {
      case "reader-center:knowledge-card-list-request":
        void this.replyForFrame(frame, async () => {
          const cards = await this.options.store.list();
          const diagnostics = this.options.store.diagnostics();
          return {
            type: "reader-center:knowledge-card-list-result",
            requestId: message.requestId,
            cards,
            malformedCount: diagnostics.malformed,
            duplicateIds: [...diagnostics.duplicateIds],
          };
        });
        return true;
      case "reader-center:knowledge-card-get-request":
        void this.replyForFrame(frame, async () => {
          try {
            const card = await this.options.store.get(message.cardId);
            return {
              type: "reader-center:knowledge-card-get-result",
              requestId: message.requestId,
              ...(card ? { card } : {}),
            };
          } catch (error) {
            return {
              type: "reader-center:knowledge-card-get-result",
              requestId: message.requestId,
              error: errorText(error),
            };
          }
        });
        return true;
      case "reader-center:knowledge-card-upsert":
        void this.replyForFrame(frame, async () => {
          try {
            await this.options.store.upsert(message.card);
            return {
              type: "reader-center:knowledge-card-write-result",
              requestId: message.requestId,
              cardId: message.card.id,
              ok: true,
            };
          } catch (error) {
            return {
              type: "reader-center:knowledge-card-write-result",
              requestId: message.requestId,
              cardId: message.card.id,
              ok: false,
              error: errorText(error),
            };
          }
        });
        return true;
      case "reader-center:knowledge-card-delete":
        void this.replyForFrame(frame, async () => {
          try {
            await this.options.store.delete(message.cardId);
            return {
              type: "reader-center:knowledge-card-write-result",
              requestId: message.requestId,
              cardId: message.cardId,
              ok: true,
            };
          } catch (error) {
            return {
              type: "reader-center:knowledge-card-write-result",
              requestId: message.requestId,
              cardId: message.cardId,
              ok: false,
              error: errorText(error),
            };
          }
        });
        return true;
      case "reader-center:knowledge-source-request": {
        const sourceLookup = this.options.sourceLookup;
        if (!sourceLookup) return false;
        void this.replyForFrame(frame, async () => {
          const result = await sourceLookup(message.annotationIds);
          return {
            type: "reader-center:knowledge-source-result",
            requestId: message.requestId,
            annotations: result.annotations,
            missingIds: result.missingIds,
          };
        });
        return true;
      }
      case "reader-center:knowledge-card-suggest": {
        const sourceLookup = this.options.sourceLookup;
        const suggestKnowledgeCard = this.options.suggestKnowledgeCard;
        if (!sourceLookup || !suggestKnowledgeCard) return false;
        void this.replyForFrame(frame, async () => {
          try {
            const result = await sourceLookup(message.annotationIds);
            if (result.missingIds.length > 0) {
              throw new Error(
                `知识卡来源不可用：${result.missingIds.slice(0, 3).join("、")}`,
              );
            }
            if (result.annotations.length === 0) {
              throw new Error("至少需要一条可用的来源摘录才能生成知识卡建议");
            }
            const suggestion = await suggestKnowledgeCard({
              annotations: suggestionAnnotations(result.annotations),
              existingTags: [...message.existingTags],
            });
            return {
              type: "reader-center:knowledge-card-suggestion",
              requestId: message.requestId,
              suggestion,
            };
          } catch (error) {
            return {
              type: "reader-center:knowledge-card-suggestion",
              requestId: message.requestId,
              error: errorText(error),
            };
          }
        });
        return true;
      }
    }
  }

  dispose(): void {
    this.disposed = true;
  }

  private async replyForFrame(
    frame: HTMLIFrameElement,
    createMessage: () => Promise<KnowledgeCardHostMessage>,
  ): Promise<void> {
    let payload: KnowledgeCardHostMessage;
    try {
      payload = await createMessage();
    } catch {
      return;
    }
    if (this.disposed || this.options.getFrame() !== frame) return;
    frame.contentWindow?.postMessage(payload, this.options.runtimeOrigin);
  }
}
