import type {
  WeReadBookmarkListResponse,
  WeReadNotebookEntry,
  WeReadNotebookPage,
  WeReadReviewEntry,
  WeReadReviewPage,
  WeReadShelfResponse,
} from "./WeReadModels";

export const WEREAD_GATEWAY_URL = "https://i.weread.qq.com/api/agent/gateway";
export const WEREAD_SKILL_VERSION = "1.0.6";

export interface WeReadHttpRequest {
  url: string;
  method: "POST";
  contentType: "application/json";
  headers: Record<string, string>;
  body: string;
}

export interface WeReadHttpResponse {
  status: number;
  text: string;
}

export class WeReadUpgradeRequiredError extends Error {}

export interface WeReadOfficialClientOptions {
  timeoutMs?:number;
  getApiKey: () => string | null;
  request: (request: WeReadHttpRequest) => Promise<WeReadHttpResponse>;
}

type JsonObject = Record<string, unknown>;

export interface WeReadShelfSummary {
  books: number;
  albums: number;
  articles: number;
  total: number;
}

export function summarizeWeReadShelf(
  shelf: WeReadShelfResponse,
): WeReadShelfSummary {
  const books = Array.isArray(shelf.books) ? shelf.books.length : 0;
  const albums = Array.isArray(shelf.albums) ? shelf.albums.length : 0;
  const articles = shelf.mp ? 1 : 0;
  return { books, albums, articles, total: books + albums + articles };
}

function safeMessage(error: unknown, apiKey: string): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split(apiKey).join("[已隐藏]");
}

function asObject(value: unknown): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("微信读书返回了无效响应");
  }
  return value as JsonObject;
}

export class WeReadOfficialClient {
  constructor(private readonly options: WeReadOfficialClientOptions) {}

  getShelf(): Promise<WeReadShelfResponse> {
    return this.call<WeReadShelfResponse>("/shelf/sync");
  }

  getBookInfo(bookId: string): Promise<JsonObject> {
    return this.call("/book/info", { bookId });
  }

  getChapterInfo(bookId: string): Promise<JsonObject> {
    return this.call("/book/chapterinfo", { bookId });
  }

  getBookmarks(bookId: string): Promise<WeReadBookmarkListResponse> {
    return this.call("/book/bookmarklist", { bookId });
  }

  getNotebookPage(count = 100, lastSort?: number): Promise<WeReadNotebookPage> {
    return this.call("/user/notebooks", {
      count,
      ...(lastSort === undefined ? {} : { lastSort }),
    });
  }

  async getAllNotebooks(): Promise<WeReadNotebookEntry[]> {
    const books: WeReadNotebookEntry[] = [];
    let lastSort: number | undefined;
    for (let pageIndex = 0; pageIndex < 100; pageIndex += 1) {
      const page = await this.getNotebookPage(100, lastSort);
      const pageBooks = Array.isArray(page.books) ? page.books : [];
      books.push(...pageBooks);
      if (page.hasMore !== 1) return books;
      const nextSort = pageBooks.at(-1)?.sort;
      if (!Number.isSafeInteger(nextSort) || nextSort === lastSort) {
        throw new Error("微信读书笔记本分页游标无效");
      }
      lastSort = nextSort;
    }
    throw new Error("微信读书笔记本分页超过安全上限");
  }

  getReviews(
    bookId: string,
    synckey = 0,
    count = 20,
  ): Promise<WeReadReviewPage> {
    return this.call("/review/list/mine", { bookid: bookId, synckey, count });
  }

  async getAllReviews(bookId: string): Promise<WeReadReviewEntry[]> {
    const reviews: WeReadReviewEntry[] = [];
    let synckey = 0;
    for (let pageIndex = 0; pageIndex < 100; pageIndex += 1) {
      const page = await this.getReviews(bookId, synckey, 100);
      const pageReviews = Array.isArray(page.reviews) ? page.reviews : [];
      reviews.push(...pageReviews);
      if (page.hasMore !== 1) return reviews;
      const nextSynckey = page.synckey;
      if (!Number.isSafeInteger(nextSynckey) || nextSynckey === synckey) {
        throw new Error("微信读书想法分页游标无效");
      }
      synckey = Number(nextSynckey);
    }
    throw new Error("微信读书想法分页超过安全上限");
  }

  getProgress(bookId: string): Promise<JsonObject> {
    return this.call("/book/getprogress", { bookId });
  }

  private async call<T extends JsonObject>(
    apiName: string,
    parameters: JsonObject = {},
  ): Promise<T> {
    const apiKey = this.options.getApiKey()?.trim();
    if (!apiKey) {
      throw new Error("请先在 Reader Center 设置中填写微信读书 API Key");
    }
    if (!apiKey.startsWith("wrk-") || apiKey.length <= 4) {
      throw new Error("请选择以 wrk- 开头的微信读书 API Key，不能使用其他服务的密钥");
    }
    let response: WeReadHttpResponse;
    let timer:ReturnType<typeof setTimeout>|undefined;
    try {
      response = await Promise.race([this.options.request({
        url: WEREAD_GATEWAY_URL,
        method: "POST",
        contentType: "application/json",
        headers: { Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          api_name: apiName,
          ...parameters,
          skill_version: WEREAD_SKILL_VERSION,
        }),
      }),new Promise<never>((_resolve,reject)=>{timer=setTimeout(()=>reject(new Error("请求超时，请稍后重试")),this.options.timeoutMs??20000);})]);
    } catch (error) {
      throw new Error(`微信读书请求失败：${safeMessage(error, apiKey)}`);
    } finally {if(timer)clearTimeout(timer);}
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`微信读书请求失败（HTTP ${response.status}）`);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(response.text);
    } catch {
      throw new Error("微信读书返回了无效响应");
    }
    const result = asObject(parsed);
    // Since official Skill 1.0.6, upgrade_info is advisory. Consume this
    // response once; only business/HTTP errors should fail the request.
    if (typeof result.errcode === "number" && result.errcode !== 0) {
      const message =
        typeof result.errmsg === "string" && result.errmsg
          ? result.errmsg
          : `错误码 ${result.errcode}`;
      throw new Error(`微信读书接口错误：${safeMessage(message, apiKey)}`);
    }
    return result as T;
  }
}
