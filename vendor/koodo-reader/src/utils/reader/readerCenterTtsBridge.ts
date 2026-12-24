export const READER_CENTER_DOUBAO_ENGINE = "reader-center-doubao";

export const READER_CENTER_DOUBAO_VOICE = {
  name: "doubao-default",
  displayName: "豆包语音 · 高品质",
  locale: "zh-CN",
  lang: "zh-CN",
  language: "zh-CN",
  plugin: READER_CENTER_DOUBAO_ENGINE,
};

type BridgeWindow = {
  parent: {
    postMessage: (
      message: unknown,
      targetOrigin?: string,
      transfer?: Transferable[]
    ) => void;
  };
  addEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
  removeEventListener: (
    type: "message",
    listener: (event: MessageEvent) => void
  ) => void;
};

type PendingRequest = {
  sessionId: string;
  resolve: (url: string) => void;
  reject: (error: Error) => void;
};

export interface ReaderCenterTtsBridgeOptions {
  runtimeWindow?: BridgeWindow;
  createObjectUrl?: (blob: Blob) => string;
  revokeObjectUrl?: (url: string) => void;
  createId?: (prefix: string) => string;
}

function defaultId(prefix: string): string {
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

function mimeForFormat(format: string): string {
  if (format === "wav") return "audio/wav";
  return "audio/mpeg";
}

export class ReaderCenterTtsBridge {
  private readonly suppliedWindow?: BridgeWindow;
  private readonly createObjectUrl: (blob: Blob) => string;
  private readonly revokeObjectUrl: (url: string) => void;
  private readonly createId: (prefix: string) => string;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly objectUrls = new Set<string>();
  private listening = false;
  private sessionId = "";

  constructor(options: ReaderCenterTtsBridgeOptions = {}) {
    this.suppliedWindow = options.runtimeWindow;
    this.createObjectUrl =
      options.createObjectUrl ?? ((blob) => URL.createObjectURL(blob));
    this.revokeObjectUrl =
      options.revokeObjectUrl ?? ((url) => URL.revokeObjectURL(url));
    this.createId = options.createId ?? defaultId;
  }

  private getRuntimeWindow(): BridgeWindow {
    if (this.suppliedWindow) return this.suppliedWindow;
    if (typeof window === "undefined") {
      throw new Error("Reader Center TTS bridge requires a browser window");
    }
    return window as unknown as BridgeWindow;
  }

  private ensureListener(): void {
    if (this.listening) return;
    this.getRuntimeWindow().addEventListener("message", this.handleMessage);
    this.listening = true;
  }

  private ensureSession(): string {
    if (!this.sessionId) this.sessionId = this.createId("tts-session");
    return this.sessionId;
  }

  private readonly handleMessage = (event: MessageEvent): void => {
    const runtimeWindow = this.getRuntimeWindow();
    if (event.source !== (runtimeWindow.parent as unknown as MessageEventSource)) {
      return;
    }
    const data = event.data as any;
    if (!data || typeof data !== "object") return;
    if (
      data.type !== "reader-center:tts-audio" &&
      data.type !== "reader-center:tts-error"
    ) {
      return;
    }
    if (typeof data.requestId !== "string" || typeof data.sessionId !== "string") {
      return;
    }
    const pending = this.pending.get(data.requestId);
    if (!pending || pending.sessionId !== data.sessionId) return;
    this.pending.delete(data.requestId);

    if (data.type === "reader-center:tts-error") {
      pending.reject(
        new Error(
          typeof data.message === "string" && data.message
            ? data.message
            : "豆包语音合成失败"
        )
      );
      return;
    }
    if (!(data.audio instanceof ArrayBuffer)) {
      pending.reject(new Error("Reader Center TTS returned invalid audio"));
      return;
    }
    const format = data.format === "wav" ? "wav" : "mp3";
    const url = this.createObjectUrl(
      new Blob([data.audio], { type: mimeForFormat(format) })
    );
    this.objectUrls.add(url);
    pending.resolve(url);
  };

  synthesize(text: string, speechRate: number): Promise<string> {
    const normalized = text.trim();
    if (!normalized) return Promise.reject(new Error("TTS text is empty"));
    this.ensureListener();
    const sessionId = this.ensureSession();
    const requestId = this.createId("tts-request");
    const promise = new Promise<string>((resolve, reject) => {
      this.pending.set(requestId, { sessionId, resolve, reject });
    });
    this.getRuntimeWindow().parent.postMessage(
      {
        type: "reader-center:tts-synthesize",
        requestId,
        sessionId,
        text: normalized,
        speechRate: Math.round(speechRate),
      },
      "*"
    );
    return promise;
  }

  cancelSession(): void {
    if (!this.sessionId) return;
    const sessionId = this.sessionId;
    this.getRuntimeWindow().parent.postMessage(
      { type: "reader-center:tts-cancel", sessionId },
      "*"
    );
    for (const [requestId, pending] of this.pending) {
      if (pending.sessionId !== sessionId) continue;
      this.pending.delete(requestId);
      pending.reject(new Error("Reader Center TTS request cancelled"));
    }
    this.sessionId = "";
  }

  startNewSession(): void {
    this.cancelSession();
    this.sessionId = this.createId("tts-session");
  }

  releaseObjectUrl(url: string): void {
    if (!this.objectUrls.delete(url)) return;
    this.revokeObjectUrl(url);
  }

  releaseAllObjectUrls(): void {
    for (const url of this.objectUrls) {
      this.revokeObjectUrl(url);
    }
    this.objectUrls.clear();
  }

  dispose(): void {
    this.cancelSession();
    this.releaseAllObjectUrls();
    if (this.listening) {
      this.getRuntimeWindow().removeEventListener("message", this.handleMessage);
      this.listening = false;
    }
  }
}

export const readerCenterTtsBridge = new ReaderCenterTtsBridge();
