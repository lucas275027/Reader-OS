export type ReaderCenterPlaybackState =
  | "playing"
  | "paused"
  | "recovering"
  | "error";

export type ReaderCenterPlaybackUiState = ReaderCenterPlaybackState | "idle";

export type ReaderCenterPlaybackEndedReason =
  | "user"
  | "page-end"
  | "chapter-end"
  | "timer"
  | "plugin-unload";

export type ReaderCenterStopRule =
  | { type: "continuous" }
  | { type: "page-group" }
  | { type: "chapter" }
  | { type: "timer"; minutes: 15 | 30 | 60 | 90; deadline: number };

export interface ReaderCenterPlaybackLocator {
  bookKey: string;
  chapterIndex: number | null;
  chapterTitle: string;
  logicalPage: number | null;
  route: string | null;
  segmentIndex: number;
  segmentCount: number;
  textAnchor: string;
}

export interface ReaderCenterPlaybackMetadata {
  bookKey: string;
  bookTitle: string;
  chapterTitle: string;
  locator: ReaderCenterPlaybackLocator | null;
  voiceLabel: string;
  speed: number;
  stopRule: ReaderCenterStopRule;
}

type PlaybackBridgeWindow = {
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

export type ReaderCenterPlaybackControlAction =
  | "pause"
  | "resume"
  | "stop"
  | "previous"
  | "next"
  | "focus-playback";

const PLAYBACK_CONTROL_ACTIONS = new Set<ReaderCenterPlaybackControlAction>([
  "pause",
  "resume",
  "stop",
  "previous",
  "next",
  "focus-playback",
]);

export interface ReaderCenterPlaybackBridgeOptions {
  runtimeWindow?: PlaybackBridgeWindow;
  createId?: () => string;
  now?: () => number;
}

function defaultId(): string {
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `playback-${random}`;
}

export class ReaderCenterPlaybackBridge {
  private readonly suppliedWindow?: PlaybackBridgeWindow;
  private readonly createId: () => string;
  private readonly now: () => number;
  private sessionId = "";
  private startedAt = 0;
  private controlHandler: ((action: ReaderCenterPlaybackControlAction) => void) | null = null;
  private listeningForControls = false;
  private localState: ReaderCenterPlaybackUiState = "idle";
  private readonly stateListeners = new Set<
    (state: ReaderCenterPlaybackUiState) => void
  >();

  constructor(options: ReaderCenterPlaybackBridgeOptions = {}) {
    this.suppliedWindow = options.runtimeWindow;
    this.createId = options.createId ?? defaultId;
    this.now = options.now ?? (() => Date.now());
  }

  private getRuntimeWindow(): PlaybackBridgeWindow {
    if (this.suppliedWindow) return this.suppliedWindow;
    if (typeof window === "undefined") {
      throw new Error("Reader Center playback bridge requires a browser window");
    }
    return window as unknown as PlaybackBridgeWindow;
  }

  private isEmbedded(): boolean {
    const runtimeWindow = this.getRuntimeWindow();
    return runtimeWindow.parent !== runtimeWindow.self;
  }

  private ensureSession(): string {
    if (!this.sessionId) {
      this.sessionId = this.createId();
      this.startedAt = this.now();
    }
    return this.sessionId;
  }

  getState(): ReaderCenterPlaybackUiState {
    return this.localState;
  }

  subscribe(
    listener: (state: ReaderCenterPlaybackUiState) => void
  ): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private updateLocalState(state: ReaderCenterPlaybackUiState): void {
    if (this.localState === state) return;
    this.localState = state;
    this.stateListeners.forEach((listener) => listener(state));
  }


  private readonly handleControlMessage = (event: MessageEvent): void => {
    const runtimeWindow = this.getRuntimeWindow();
    if (
      event.source !==
      (runtimeWindow.parent as unknown as MessageEventSource)
    ) {
      return;
    }
    const data = event.data as Record<string, unknown> | null;
    if (!data || data.type !== "reader-center:tts-control") return;
    if (!this.sessionId || data.sessionId !== this.sessionId) return;
    const action = data.action as ReaderCenterPlaybackControlAction;
    if (!PLAYBACK_CONTROL_ACTIONS.has(action)) return;
    this.controlHandler?.(action);
  };

  setControlHandler(
    handler: ((action: ReaderCenterPlaybackControlAction) => void) | null
  ): void {
    this.controlHandler = handler;
    const runtimeWindow = this.getRuntimeWindow();
    if (handler && !this.listeningForControls && runtimeWindow.addEventListener) {
      runtimeWindow.addEventListener("message", this.handleControlMessage);
      this.listeningForControls = true;
    } else if (
      !handler &&
      this.listeningForControls &&
      runtimeWindow.removeEventListener
    ) {
      runtimeWindow.removeEventListener("message", this.handleControlMessage);
      this.listeningForControls = false;
    }
  }

  publish(
    state: ReaderCenterPlaybackState,
    metadata: ReaderCenterPlaybackMetadata
  ): void {
    this.updateLocalState(state);
    if (!this.isEmbedded()) return;
    const sessionId = this.ensureSession();
    const updatedAt = Math.max(this.startedAt, this.now());
    this.getRuntimeWindow().parent.postMessage(
      {
        type: "reader-center:tts-playback-state",
        sessionId,
        state,
        bookKey: metadata.bookKey,
        bookTitle: metadata.bookTitle,
        chapterTitle: metadata.chapterTitle,
        locator: metadata.locator,
        voiceLabel: metadata.voiceLabel,
        speed: metadata.speed,
        stopRule: metadata.stopRule,
        startedAt: this.startedAt,
        updatedAt,
      },
      "*"
    );
  }

  end(reason: ReaderCenterPlaybackEndedReason): void {
    this.updateLocalState("idle");
    if (!this.sessionId) return;
    const sessionId = this.sessionId;
    this.sessionId = "";
    this.startedAt = 0;
    if (!this.isEmbedded()) return;
    this.getRuntimeWindow().parent.postMessage(
      {
        type: "reader-center:tts-playback-ended",
        sessionId,
        reason,
      },
      "*"
    );
  }

  dispose(): void {
    this.end("plugin-unload");
    this.setControlHandler(null);
  }
}

export const readerCenterPlaybackBridge = new ReaderCenterPlaybackBridge();
