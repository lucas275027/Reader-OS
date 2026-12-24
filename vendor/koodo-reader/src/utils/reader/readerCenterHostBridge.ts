interface BridgeDatabase {
  getRecord(key: string, table: string): Promise<any>;
}

interface BridgeConfig {
  setObjectConfig(bookKey: string, value: object, name: string): void;
}

interface BridgeDependencies {
  database: BridgeDatabase;
  config: BridgeConfig;
  parentWindow: MessageEventSource | null;
  navigate: (hashPath: string) => void;
}

export interface ReaderCenterAiReadingMessage { role: "user" | "assistant"; content: string; }
export interface ReaderCenterAiReadingQuery {
  purpose?: "book-metadata" | "reading-plan" | "book-classification";
  bookKey: string; bookTitle: string; chapter: string; question: string;
  selectedText: string; context: string; history: ReaderCenterAiReadingMessage[];
}
interface ReaderCenterAiBridgeOptions {
  parentWindow?: any; messageTarget?: EventTarget; requestId?: string; timeoutMs?: number; signal?: AbortSignal;
}
const createAiRequestId = () => `reader-ai-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
function resolveAiBridge(options: ReaderCenterAiBridgeOptions) {
  return {
    parentWindow: options.parentWindow ?? window.parent,
    messageTarget: options.messageTarget ?? window,
    requestId: options.requestId || createAiRequestId(),
    timeoutMs: options.timeoutMs ?? 12000,
    signal: options.signal,
  };
}
function waitForAiHostMessage<T>(options: {
  parentWindow:any; messageTarget:EventTarget; requestId:string; timeoutMs:number;
  type:string; read:(data:any)=>T|null; signal?: AbortSignal;
}): Promise<T> {
  return new Promise((resolve,reject)=>{
    if(options.signal?.aborted){reject(new Error("AI问书请求已取消"));return;}
    let timer: ReturnType<typeof setTimeout> | null = null;
    const cleanup=()=>{
      options.messageTarget.removeEventListener("message",onMessage as EventListener);
      options.signal?.removeEventListener("abort",onAbort);
      if(timer) clearTimeout(timer);
    };
    const onMessage=(event:Event)=>{
      const message=event as MessageEvent; const data=message.data;
      if(message.source!==options.parentWindow || !data || typeof data!=="object" ||
         data.type!==options.type || data.requestId!==options.requestId) return;
      if(typeof data.error==="string" && data.error){ cleanup(); reject(new Error(data.error)); return; }
      const result=options.read(data); if(result===null) return; cleanup(); resolve(result);
    };
    const onAbort=()=>{cleanup();reject(new Error("AI问书请求已取消"));};
    options.messageTarget.addEventListener("message",onMessage as EventListener);
    options.signal?.addEventListener("abort",onAbort,{once:true});
    timer=setTimeout(()=>{ cleanup(); reject(new Error("AI问书连接 Reader OS 超时")); },options.timeoutMs);
  });
}
export function requestReaderCenterAiStatus(options: ReaderCenterAiBridgeOptions = {}): Promise<{configured:boolean}> {
  if(options.signal?.aborted)return Promise.reject(new Error("AI问书请求已取消"));
  const bridge=resolveAiBridge(options);
  const response=waitForAiHostMessage<{configured:boolean}>({
    ...bridge,type:"reader-center:ai-reading-status",
    read:(data)=>typeof data.configured==="boolean"?{configured:data.configured}:null,
  });
  bridge.parentWindow.postMessage({type:"reader-center:ai-reading-status-request",requestId:bridge.requestId},"*");
  return response;
}
export function requestReaderCenterAi(input: ReaderCenterAiReadingQuery, options: ReaderCenterAiBridgeOptions = {}): Promise<string> {
  if(options.signal?.aborted)return Promise.reject(new Error("AI问书请求已取消"));
  const bridge=resolveAiBridge(options);
  const response=waitForAiHostMessage<string>({
    ...bridge,type:"reader-center:ai-reading-result",
    read:(data)=>typeof data.answer==="string" && data.answer.trim()?data.answer.trim():null,
  });
  bridge.parentWindow.postMessage({type:"reader-center:ai-reading-query",requestId:bridge.requestId,...input},"*");
  return response;
}
export function openReaderCenterAiSettings(parentWindow:any=window.parent):void {
  parentWindow.postMessage({type:"reader-center:open-ai-settings"},"*");
}

export const READER_CENTER_PREPARE_SUSPEND_EVENT =
  "reader-center-prepare-suspend";

function boundedString(value: unknown, maximumLength: number): value is string {
  return (
    typeof value === "string" && value.length > 0 && value.length <= maximumLength
  );
}

export async function handleReaderCenterHostMessage(
  event: MessageEvent,
  dependencies: BridgeDependencies
): Promise<void> {
  if (event.source !== dependencies.parentWindow) return;
  if (event.data?.type === 'reader-center:preferences') {
    const {handlePreferenceRequest}=await import('./readerPreferences');
    handlePreferenceRequest(event, dependencies.parentWindow);
    return;
  }
  const data = event.data;
  if (
    data &&
    typeof data === "object" &&
    data.type === "reader-center:toggle-contents"
  ) {
    window.dispatchEvent(
      new CustomEvent("koodo-nav-tab-toggle", {
        detail: { tab: "contents" },
      }),
    );
    return;
  }
  if (
    data &&
    typeof data === "object" &&
    data.type === "reader-center:prepare-suspend" &&
    boundedString(data.requestId, 100)
  ) {
    window.dispatchEvent(
      new CustomEvent(READER_CENTER_PREPARE_SUSPEND_EVENT, {
        detail: { requestId: data.requestId },
      })
    );
    return;
  }
  if (
    !data ||
    typeof data !== "object" ||
    data.type !== "reader-center:open-annotation" ||
    !boundedString(data.bookKey, 300) ||
    !boundedString(data.annotationId, 200)
  ) {
    return;
  }
  const [book, note] = await Promise.all([
    dependencies.database.getRecord(data.bookKey, "books"),
    dependencies.database.getRecord(data.annotationId, "notes"),
  ]);
  if (!book || !note || note.bookKey !== data.bookKey) return;
  const format = String(book.format || "").toLowerCase();
  if (!/^[a-z0-9]+$/.test(format)) return;
  try {
    const location = JSON.parse(note.cfi || "{}");
    if (location && typeof location === "object" && !Array.isArray(location)) {
      dependencies.config.setObjectConfig(
        data.bookKey,
        location,
        "recordLocation"
      );
    }
  } catch {
    // A malformed legacy location must not prevent opening the book.
  }
  dependencies.navigate(
    `/${format}/${encodeURIComponent(data.bookKey)}?title=${encodeURIComponent(
      String(book.name || "")
    )}&file=${encodeURIComponent(data.bookKey)}`
  );
}

let installed = false;

export function installReaderCenterHostBridge(
  database: BridgeDatabase,
  config: BridgeConfig
): void {
  if (installed) return;
  installed = true;
  window.addEventListener("message", (event) => {
    void handleReaderCenterHostMessage(event, {
      database,
      config,
      parentWindow: window.parent,
      navigate: (hashPath) => {
        window.location.hash = hashPath;
      },
    });
  });
}


export function openReaderCenterServiceSettings(section: 'weread' | 'ai' | 'speech' | 'general' | 'library' | 'advanced'): void {
  window.parent.postMessage({type:'reader-center:open-ai-settings', section}, '*');
}
