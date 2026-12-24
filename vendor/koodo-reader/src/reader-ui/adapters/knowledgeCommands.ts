import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
export interface KnowledgeSourceAnnotation {
  id: string;
  bookKey: string;
  bookTitle: string;
  chapter: string;
  quote: string;
  note: string;
  tags: string[];
  createdAt: number | null;
}
export interface KnowledgeSuggestion {
  title: string;
  statement: string;
  cardType: string;
  tags: string[];
  aiInsight?: string;
}
const requestId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
export function createKnowledgeCommands(signal?: AbortSignal) {
  const request = <T,>(payload: Record<string, unknown>, type: string, read: (data: any) => T | null, timeout = 8000): Promise<T> => new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('操作已取消'));
      return;
    }
    const parent = window.parent;
    let timer: ReturnType<typeof setTimeout>;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      signal?.removeEventListener('abort', cancel);
      clearTimeout(timer);
    };
    const cancel = () => {
      cleanup();
      reject(new Error('操作已取消'));
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (event.source !== parent || !data || typeof data !== 'object' || data.type !== type || data.requestId !== payload.requestId) return;
      if (typeof data.error === 'string' && data.error) {
        cleanup();
        reject(new Error(data.error));
        return;
      }
      const result = read(data);
      if (result === null) return;
      cleanup();
      resolve(result);
    };
    window.addEventListener('message', onMessage);
    signal?.addEventListener('abort', cancel, {
      once: true
    });
    timer = setTimeout(() => {
      cleanup();
      reject(new Error('连接 Reader OS 超时，请重试'));
    }, timeout);
    try {
      parent.postMessage(payload, '*');
    } catch (reason) {
      cleanup();
      reject(reason);
    }
  });
  return {
    list: () => request<KnowledgeCardSummary[]>({
      type: 'reader-center:knowledge-card-list-request',
      requestId: requestId('knowledge-list')
    }, 'reader-center:knowledge-card-list-result', data => Array.isArray(data.cards) ? data.cards.filter((card: any) => card && typeof card.id === 'string' && Array.isArray(card.sourceAnnotationIds) && Array.isArray(card.sourceBookKeys)) : null),
    sources: (annotationIds: string[]) => annotationIds.length ? request<{
      annotations: KnowledgeSourceAnnotation[];
      missingIds: string[];
    }>({
      type: 'reader-center:knowledge-source-request',
      requestId: requestId('knowledge-source'),
      annotationIds
    }, 'reader-center:knowledge-source-result', data => Array.isArray(data.annotations) && Array.isArray(data.missingIds) ? {
      annotations: data.annotations,
      missingIds: data.missingIds
    } : null) : Promise.resolve({
      annotations: [],
      missingIds: []
    }),
    writeCard: (card: KnowledgeCardSummary) => request<boolean>({
      type: 'reader-center:knowledge-card-upsert',
      requestId: requestId('knowledge-write'),
      card
    }, 'reader-center:knowledge-card-write-result', data => data.cardId === card.id && typeof data.ok === 'boolean' ? data.ok : null),
    suggest: (annotationIds: string[], existingTags: string[]) => request<KnowledgeSuggestion>({
      type: 'reader-center:knowledge-card-suggest',
      requestId: requestId('knowledge-suggest'),
      annotationIds,
      existingTags
    }, 'reader-center:knowledge-card-suggestion', data => data.suggestion && typeof data.suggestion.title === 'string' && typeof data.suggestion.statement === 'string' && Array.isArray(data.suggestion.tags) ? data.suggestion : null, 12000)
  };
}
