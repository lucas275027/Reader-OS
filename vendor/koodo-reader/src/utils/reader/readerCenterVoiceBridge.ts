export interface ReaderCenterVoiceOption {
  id: string;
  label: string;
  locale: string;
}

export interface ReaderCenterVoiceCatalog {
  voices: ReaderCenterVoiceOption[];
  selectedVoiceId: string | null;
  selectedVoiceLabel: string;
}

type VoiceBridgeWindow = {
  parent: {
    postMessage: (message: unknown, targetOrigin?: string) => void;
  };
  self: unknown;
  addEventListener?: (
    type: "message",
    listener: (event: MessageEvent) => void
  ) => void;
  removeEventListener?: (
    type: "message",
    listener: (event: MessageEvent) => void
  ) => void;
};

export interface ReaderCenterVoiceBridgeOptions {
  runtimeWindow?: VoiceBridgeWindow;
}

type CatalogListener = (catalog: ReaderCenterVoiceCatalog) => void;
type ErrorListener = (message: string) => void;

type PendingSelection = {
  voiceId: string;
  resolve: (catalog: ReaderCenterVoiceCatalog) => void;
  reject: (error: Error) => void;
};

function boundedString(value: unknown, maximum = 300): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maximum;
}

function parseCatalog(value: unknown): ReaderCenterVoiceCatalog | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    record.type !== "reader-center:tts-voice-catalog" ||
    !Array.isArray(record.voices) ||
    record.voices.length > 100 ||
    (record.selectedVoiceId !== null && !boundedString(record.selectedVoiceId, 200)) ||
    !boundedString(record.selectedVoiceLabel, 300)
  ) {
    return null;
  }
  const voices: ReaderCenterVoiceOption[] = [];
  for (const value of record.voices) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const voice = value as Record<string, unknown>;
    if (
      !boundedString(voice.id, 200) ||
      !boundedString(voice.label, 300) ||
      !boundedString(voice.locale, 100)
    ) {
      return null;
    }
    voices.push({ id: voice.id, label: voice.label, locale: voice.locale });
  }
  return {
    voices,
    selectedVoiceId: record.selectedVoiceId as string | null,
    selectedVoiceLabel: record.selectedVoiceLabel,
  };
}

export class ReaderCenterVoiceBridge {
  private readonly suppliedWindow?: VoiceBridgeWindow;
  private catalogListener: CatalogListener | null = null;
  private errorListener: ErrorListener | null = null;
  private listening = false;
  private pendingSelection: PendingSelection | null = null;
  private lastCatalog: ReaderCenterVoiceCatalog | null = null;

  constructor(options: ReaderCenterVoiceBridgeOptions = {}) {
    this.suppliedWindow = options.runtimeWindow;
  }

  private getRuntimeWindow(): VoiceBridgeWindow {
    if (this.suppliedWindow) return this.suppliedWindow;
    if (typeof window === "undefined") {
      throw new Error("Reader Center voice bridge requires a browser window");
    }
    return window as unknown as VoiceBridgeWindow;
  }

  private isEmbedded(): boolean {
    const runtimeWindow = this.getRuntimeWindow();
    return runtimeWindow.parent !== runtimeWindow.self;
  }

  isEmbeddedRuntime(): boolean {
    return this.isEmbedded();
  }

  private ensureListener(): void {
    if (this.listening) return;
    const runtimeWindow = this.getRuntimeWindow();
    runtimeWindow.addEventListener?.("message", this.handleMessage);
    this.listening = true;
  }

  private readonly handleMessage = (event: MessageEvent): void => {
    const runtimeWindow = this.getRuntimeWindow();
    if (event.source !== (runtimeWindow.parent as unknown as MessageEventSource)) {
      return;
    }
    const data = event.data as Record<string, unknown> | null;
    if (!data) return;
    if (data.type === "reader-center:tts-voice-error") {
      const message = boundedString(data.message, 1_000)
        ? data.message
        : "豆包音色切换失败";
      if (this.pendingSelection) {
        const pending = this.pendingSelection;
        this.pendingSelection = null;
        pending.reject(new Error(message));
      } else {
        this.errorListener?.(message);
      }
      return;
    }
    const catalog = parseCatalog(data);
    if (!catalog) return;
    this.lastCatalog = catalog;
    this.catalogListener?.(catalog);
    if (
      this.pendingSelection &&
      catalog.selectedVoiceId === this.pendingSelection.voiceId
    ) {
      const pending = this.pendingSelection;
      this.pendingSelection = null;
      pending.resolve(catalog);
    }
  };

  subscribe(listener: CatalogListener, onError?: ErrorListener): () => void {
    this.catalogListener = listener;
    this.errorListener = onError ?? null;
    this.ensureListener();
    return () => {
      if (this.catalogListener === listener) this.catalogListener = null;
      if (this.errorListener === onError) this.errorListener = null;
    };
  }

  getCatalog(): ReaderCenterVoiceCatalog | null {
    return this.lastCatalog;
  }

  requestCatalog(): void {
    if (!this.isEmbedded()) return;
    this.ensureListener();
    this.getRuntimeWindow().parent.postMessage(
      { type: "reader-center:tts-voice-catalog-request" },
      "*"
    );
  }

  selectVoice(voiceId: string): Promise<ReaderCenterVoiceCatalog> {
    if (!boundedString(voiceId, 200)) {
      return Promise.reject(new Error("无效的豆包音色"));
    }
    if (!this.isEmbedded()) {
      return Promise.reject(new Error("豆包音色仅在 Lucas Reader OS 中可用"));
    }
    this.ensureListener();
    if (this.pendingSelection) {
      this.pendingSelection.reject(new Error("豆包音色选择已被新的选择替代"));
      this.pendingSelection = null;
    }
    const promise = new Promise<ReaderCenterVoiceCatalog>((resolve, reject) => {
      this.pendingSelection = { voiceId, resolve, reject };
    });
    this.getRuntimeWindow().parent.postMessage(
      { type: "reader-center:tts-select-voice", voiceId },
      "*"
    );
    return promise;
  }

  dispose(): void {
    if (this.pendingSelection) {
      this.pendingSelection.reject(new Error("Reader Center voice bridge disposed"));
      this.pendingSelection = null;
    }
    const runtimeWindow = this.getRuntimeWindow();
    if (this.listening) {
      runtimeWindow.removeEventListener?.("message", this.handleMessage);
      this.listening = false;
    }
    this.catalogListener = null;
    this.errorListener = null;
    this.lastCatalog = null;
  }
}

export const readerCenterVoiceBridge = new ReaderCenterVoiceBridge();
