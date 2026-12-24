import type {WeReadRequest} from '../weread/WeReadProtocol';
import type {ReaderStateSave,ReaderStateRevision} from '../import/VaultReaderStateStore';
import {
  parseRuntimeMessage,
  type ReaderCenterAiReadingQuery,
  type ReaderCenterAiTagRequest,
  type ReaderCenterAiTagResult,
  type ReaderCenterAnnotation,
  type ReaderCenterBookFile,
} from "../runtime/ReaderCenterProtocol";
import { computeBottomInset } from "../runtime/RuntimeSecurityPolicy";
import { PRODUCT_NAME } from "../product";
import type { TtsAudioResult, TtsSynthesisInput } from "../tts/TtsProvider";
import type { ReaderTtsVoiceCatalogSnapshot } from "../tts/DoubaoVoiceCatalog";
import { TtsSessionGate } from "../tts/TtsSessionGate";
import {
  ReaderPlaybackCoordinator,
  type ReaderPlaybackControlAction,
} from "../playback/ReaderPlaybackCoordinator";
import {
  KnowledgeCardHostBridge,
  type KnowledgeCardStoreLike,
} from "../knowledge/KnowledgeCardHostBridge";
import type { KnowledgeSourceAnnotation } from "../knowledge/KnowledgeSourceMarkdown";
import type {
  KnowledgeCardSuggestion,
  KnowledgeCardSuggestionInput,
} from "../ai/AiKnowledgeCardSuggester";

export interface ReaderCenterImportFile {
  name: string;
  data: ArrayBuffer;
}

export const DEFAULT_BACKGROUND_SUSPEND_DELAY_MS = 30_000;
const SUSPEND_SNAPSHOT_TIMEOUT_MS = 1_000;

interface ReaderResumeSession {
  bookKey: string | null;
  route: string;
  position: Record<string, unknown> | null;
}

interface PendingSuspendSnapshot {
  frame: HTMLIFrameElement;
  requestId: string;
  resolve: () => void;
  timeout: ReturnType<typeof setTimeout>;
}

import type {BookMetadataSave,BookMetadataRevision} from "../import/VaultBookMetadataStore";

export interface ReaderViewHostOptions {
  onWeReadRequest?: (request:WeReadRequest)=>Promise<unknown>;
  onSaveReaderState?: (request:ReaderStateSave)=>Promise<ReaderStateRevision>;
  onSaveBookMetadata?: (request:BookMetadataSave)=>Promise<BookMetadataRevision>;
  openExternal: (href: string) => Promise<void>;
  getObstructionTop: () => number | null;
  onAnnotationUpsert: (annotation: ReaderCenterAnnotation) => Promise<void>;
  onAnnotationDelete: (annotation: {
    id: string;
    bookKey: string;
    bookTitle: string;
  }) => Promise<void>;
  onPersistBooks: (files: ReaderCenterBookFile[]) => Promise<void>;
  onAiTagSuggest: (request: ReaderCenterAiTagRequest) => Promise<ReaderCenterAiTagResult>;
  onAiReaderAsk: (request: ReaderCenterAiReadingQuery) => Promise<string>;
  getAiReaderStatus: () => { configured: boolean };
  onOpenAiSettings: (section?: "weread" | "ai" | "speech" | "advanced" | "general" | "library") => void;
  onTtsSynthesize: (input: TtsSynthesisInput) => Promise<TtsAudioResult>;
  getTtsVoiceCatalog: () => ReaderTtsVoiceCatalogSnapshot;
  onTtsVoiceSelect: (voiceId: string) => Promise<ReaderTtsVoiceCatalogSnapshot>;
  knowledgeCardStore?: KnowledgeCardStoreLike;
  knowledgeSourceLookup?: (annotationIds: string[]) => Promise<{
    annotations: KnowledgeSourceAnnotation[];
    missingIds: string[];
  }>;
  knowledgeCardSuggester?: (
    input: KnowledgeCardSuggestionInput,
  ) => Promise<KnowledgeCardSuggestion>;
  playbackCoordinator?: ReaderPlaybackCoordinator;
}

export function isReaderActivelyUsed(
  isLeafActive: boolean,
  _isObsidianFocused: boolean,
  isLeafVisible = false,
): boolean {
  // A split pane can remain visible while focus belongs to another leaf.
  return isLeafActive || isLeafVisible;
}

export class ReaderViewHost {
  private container: HTMLElement | null = null;
  private frame: HTMLIFrameElement | null = null;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSuspendSnapshot: PendingSuspendSnapshot | null = null;
  private resumeSession: ReaderResumeSession | null = null;
  private active = true;
  private suspendSequence = 0;
  private isListening = false;
  private readonly runtimeOrigin: string;
  private readonly ttsSessions = new TtsSessionGate();
  private readonly options: ReaderViewHostOptions;
  private readonly playbackCoordinator: ReaderPlaybackCoordinator | null;
  private readonly knowledgeCardBridge: KnowledgeCardHostBridge | null;
  private unsubscribePlaybackCoordinator: (() => void) | null = null;
  private suspendDelayMs = DEFAULT_BACKGROUND_SUSPEND_DELAY_MS;
  private readonly runtimeMessageListener = (event: MessageEvent): void => {
    this.handleRuntimeMessage(event);
  };
  private readonly viewportListener = (): void => {
    this.publishViewportInsets();
  };

  constructor(
    private readonly runtimeUrl: string,
    options: Partial<ReaderViewHostOptions> = {},
  ) {
    this.runtimeOrigin = new URL(runtimeUrl).origin;
    this.playbackCoordinator = options.playbackCoordinator ?? null;
    this.knowledgeCardBridge = options.knowledgeCardStore
      ? new KnowledgeCardHostBridge({
          runtimeOrigin: this.runtimeOrigin,
          getFrame: () => this.frame,
          store: options.knowledgeCardStore,
          sourceLookup: options.knowledgeSourceLookup,
          suggestKnowledgeCard: options.knowledgeCardSuggester,
        })
      : null;
    this.options = {
      onWeReadRequest: options.onWeReadRequest,
      openExternal: options.openExternal ?? (async () => undefined),
      getObstructionTop: options.getObstructionTop ?? (() => null),
      onAnnotationUpsert:
        options.onAnnotationUpsert ?? (async () => undefined),
      onAnnotationDelete:
        options.onAnnotationDelete ?? (async () => undefined),
      onSaveBookMetadata: options.onSaveBookMetadata,
      onSaveReaderState: options.onSaveReaderState,
      onPersistBooks: options.onPersistBooks ?? (async () => undefined),
      onAiTagSuggest:
        options.onAiTagSuggest ??
        (async () => {
          throw new Error("AI 标签推荐未配置");
        }),
      onAiReaderAsk:
        options.onAiReaderAsk ??
        (async () => {
          throw new Error("AI问书未配置");
        }),
      getAiReaderStatus:
        options.getAiReaderStatus ?? (() => ({ configured: false })),
      onOpenAiSettings: options.onOpenAiSettings ?? (() => undefined),
      onTtsSynthesize:
        options.onTtsSynthesize ??
        (async () => {
          throw new Error("Reader Center TTS provider is unavailable");
        }),
      getTtsVoiceCatalog:
        options.getTtsVoiceCatalog ??
        (() => {
          throw new Error("Reader Center TTS voice catalog is unavailable");
        }),
      onTtsVoiceSelect:
        options.onTtsVoiceSelect ??
        (async () => {
          throw new Error("Reader Center TTS voice selection is unavailable");
        }),
      knowledgeCardStore: options.knowledgeCardStore,
      knowledgeSourceLookup: options.knowledgeSourceLookup,
      knowledgeCardSuggester: options.knowledgeCardSuggester,
      playbackCoordinator: this.playbackCoordinator ?? undefined,
    };
    this.unsubscribePlaybackCoordinator = this.playbackCoordinator?.subscribe(
      () => this.reconcileBackgroundSuspend(),
    ) ?? null;
  }

  getRuntimeUrl(): string {
    return this.runtimeUrl;
  }

  mount(container: HTMLElement): HTMLIFrameElement {
    this.container = container;
    if (this.frame) {
      return this.frame;
    }

    const frame = document.createElement("iframe");
    frame.className = "reader-center-koodo-frame";
    frame.title = PRODUCT_NAME;
    frame.allow = "fullscreen; clipboard-read; clipboard-write; local-fonts";
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute(
      "sandbox",
      "allow-scripts allow-same-origin allow-downloads",
    );
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.src = this.getResumeUrl();
    container.append(frame);
    this.frame = frame;
    this.ensureRuntimeMessageListener();
    frame.addEventListener("load", this.viewportListener, { once: true });
    this.publishViewportInsets();
    return frame;
  }

  getFrame(): HTMLIFrameElement | null {
    return this.frame;
  }

  navigateWeRead(): void {
    const frame=this.setActive(true);if(!frame)return;
    const url=new URL(this.runtimeUrl);url.hash='/manager/weread';frame.src=url.toString();
  }

  navigateLibrary(): void {
    if (!this.frame) return;
    const libraryUrl = new URL(this.runtimeUrl);
    libraryUrl.hash = "/manager/home";
    this.frame.src = libraryUrl.toString();
  }

  toggleContents(): void {
    this.frame?.contentWindow?.postMessage(
      { type: "reader-center:toggle-contents" },
      this.runtimeOrigin,
    );
  }

  sendPlaybackControl(
    action: ReaderPlaybackControlAction,
    sessionId?: string,
  ): boolean {
    const session = this.playbackCoordinator?.getSession();
    const activeSessionId = sessionId ?? session?.sessionId;
    const target = this.frame?.contentWindow;
    if (!target || !activeSessionId) return false;
    target.postMessage(
      {
        type: "reader-center:tts-control",
        sessionId: activeSessionId,
        action,
      },
      this.runtimeOrigin,
    );
    return true;
  }

  private postTtsVoiceCatalog(
    target: Window,
    catalog: ReaderTtsVoiceCatalogSnapshot,
  ): void {
    target.postMessage(
      {
        type: "reader-center:tts-voice-catalog",
        voices: catalog.voices,
        selectedVoiceId: catalog.selectedVoiceId,
        selectedVoiceLabel: catalog.selectedVoiceLabel,
      },
      this.runtimeOrigin,
    );
  }

  private postTtsVoiceError(target: Window, error: unknown): void {
    const message =
      error instanceof Error ? error.message : "豆包音色切换失败";
    target.postMessage(
      {
        type: "reader-center:tts-voice-error",
        message: message.slice(0, 1_000),
      },
      this.runtimeOrigin,
    );
  }

  handleRuntimeMessage(event: MessageEvent): void {
    const frame = this.frame;
    const runtimeWindow = frame?.contentWindow;
    if (
      !frame ||
      !runtimeWindow ||
      event.source !== runtimeWindow ||
      event.origin !== this.runtimeOrigin
    ) {
      return;
    }
    if (this.knowledgeCardBridge?.handleRuntimeMessage(event)) {
      return;
    }
    const message = parseRuntimeMessage(event.data);
    if (message?.type === "reader-center:tts-voice-catalog-request") {
      try {
        this.postTtsVoiceCatalog(
          runtimeWindow,
          this.options.getTtsVoiceCatalog(),
        );
      } catch (error) {
        this.postTtsVoiceError(runtimeWindow, error);
      }
      return;
    }
    if (message?.type === "reader-center:tts-select-voice") {
      void this.options
        .onTtsVoiceSelect(message.voiceId)
        .then((catalog) => this.postTtsVoiceCatalog(runtimeWindow, catalog))
        .catch((error) => this.postTtsVoiceError(runtimeWindow, error));
      return;
    }
    if (message?.type === "reader-center:tts-playback-state") {
      this.playbackCoordinator?.setSession(this, {
        sessionId: message.sessionId,
        state: message.state,
        bookKey: message.bookKey,
        bookTitle: message.bookTitle,
        chapterTitle: message.chapterTitle,
        playbackLocator: message.locator,
        voiceLabel: message.voiceLabel,
        speed: message.speed,
        stopRule: message.stopRule,
        startedAt: message.startedAt,
        updatedAt: message.updatedAt,
      });
      return;
    }
    if (message?.type === "reader-center:tts-playback-ended") {
      this.playbackCoordinator?.endSession(this, message.sessionId);
      return;
    }
    if (message?.type === "reader-center:tts-cancel") {
      this.ttsSessions.cancel(message.sessionId);
      return;
    }
    if (message?.type === "reader-center:tts-synthesize") {
      const sourceFrame = frame;
      const requestId = message.requestId;
      const sessionId = message.sessionId;
      void this.ttsSessions
        .run(sessionId, () =>
          this.options.onTtsSynthesize({
            text: message.text,
            speechRate: message.speechRate,
            sessionId,
          }),
        )
        .then((result) => {
          if (!result || this.frame !== sourceFrame) return;
          const audio = result.audio;
          runtimeWindow.postMessage(
            {
              type: "reader-center:tts-audio",
              requestId,
              sessionId,
              format: result.format,
              audio,
            },
            this.runtimeOrigin,
            [audio],
          );
        })
        .catch((error) => {
          if (
            this.frame !== sourceFrame ||
            this.ttsSessions.isCancelled(sessionId)
          ) {
            return;
          }
          const detail =
            error instanceof Error ? error.message : "豆包语音合成失败";
          runtimeWindow.postMessage(
            {
              type: "reader-center:tts-error",
              requestId,
              sessionId,
              message: detail.slice(0, 1_000),
            },
            this.runtimeOrigin,
          );
        });
      return;
    }
    if (message?.type === "reader-center:suspend-state") {
      const pending = this.pendingSuspendSnapshot;
      if (
        !pending ||
        pending.frame !== frame ||
        message.requestId !== pending.requestId
      ) {
        return;
      }
      this.resumeSession = {
        bookKey: message.bookKey,
        route: message.route,
        position: message.position,
      };
      clearTimeout(pending.timeout);
      this.pendingSuspendSnapshot = null;
      pending.resolve();
      return;
    }
    if (message?.type === "reader-center:open-book-link") {
      void this.options.openExternal(message.href).catch((error) => {
        console.error("Reader Center could not open a book link", error);
      });
      return;
    }
    if (message?.type === "reader-center:annotation-upsert") {
      void this.options.onAnnotationUpsert(message.annotation).catch((error) => {
        console.error("Reader Center could not save an annotation", error);
      });
      return;
    }
    if (message?.type === "reader-center:annotation-delete") {
      void this.options
        .onAnnotationDelete({
          id: message.id,
          bookKey: message.bookKey,
          bookTitle: message.bookTitle,
        })
        .catch((error) => {
          console.error("Reader Center could not delete an annotation", error);
        });
      return;
    }
    if(message?.type === "reader-center:reader-state-save") {
      const {requestId,type:_type,...request}=message;
      const reply=(payload:object)=>{if(this.frame===frame)runtimeWindow.postMessage({type:"reader-center:reader-state-result",requestId,...payload},this.runtimeOrigin);};
      void Promise.resolve().then(()=>{if(!this.options.onSaveReaderState)throw Error("阅读同步不可用，请同时更新两端插件");return this.options.onSaveReaderState(request);}).then(record=>reply({record})).catch(error=>reply({error:error instanceof Error?error.message.slice(0,1000):"阅读状态保存失败"}));
      return;
    }
    if (message?.type === "reader-center:book-metadata-save") {
      const {requestId,type:_type,...request}=message;
      const reply=(payload:object)=>{if(this.frame===frame)runtimeWindow.postMessage({type:"reader-center:book-metadata-result",requestId,...payload},this.runtimeOrigin);};
      void Promise.resolve().then(()=>{
        if(!this.options.onSaveBookMetadata)throw Error("书籍资料同步不可用，请更新插件");
        return this.options.onSaveBookMetadata(request);
      }).then(record=>reply({record})).catch(error=>reply({error:error instanceof Error?error.message.slice(0,1000):"书籍资料写入失败"}));
      return;
    }
    if (message?.type === "reader-center:persist-books") {
      const {requestId}=message;
      const reply=(payload:object)=>{if(requestId&&this.frame===frame)runtimeWindow.postMessage({type:"reader-center:persist-books-result",requestId,...payload},this.runtimeOrigin);};
      void this.options.onPersistBooks(message.files).then(()=>reply({saved:true})).catch((error) => {
        reply({error:error instanceof Error?error.message:"原书保存失败"});
        console.error("Reader Center could not persist imported books", error);
      });
      return;
    }
    if (message?.type === "reader-center:ai-reading-status-request") {
      runtimeWindow.postMessage(
        {
          type: "reader-center:ai-reading-status",
          requestId: message.requestId,
          configured: this.options.getAiReaderStatus().configured,
        },
        this.runtimeOrigin,
      );
      return;
    }
    if(message?.type==='reader-center:weread-request'){
      const {type:_type,requestId,...request}=message;
      const action=this.options.onWeReadRequest?.(request)??Promise.reject(new Error('当前宿主尚未接入微信读书，请更新 Reader OS 插件。'));
      void action.then(result=>{if(this.frame===frame)runtimeWindow.postMessage({type:'reader-center:weread-result',requestId,result},this.runtimeOrigin);},error=>{if(this.frame===frame)runtimeWindow.postMessage({type:'reader-center:weread-result',requestId,error:error instanceof Error?error.message.slice(0,500):'微信读书操作失败，请重试。'},this.runtimeOrigin);});
      return;
    }
    if (message?.type === "reader-center:open-ai-settings") {
      this.options.onOpenAiSettings(message.section);
      return;
    }
    if (message?.type === "reader-center:ai-reading-query") {
      const { requestId, type: _type, ...request } = message;
      void this.options
        .onAiReaderAsk(request)
        .then((answer) => {
          runtimeWindow.postMessage(
            {
              type: "reader-center:ai-reading-result",
              requestId,
              answer,
            },
            this.runtimeOrigin,
          );
        })
        .catch((error) => {
          runtimeWindow.postMessage(
            {
              type: "reader-center:ai-reading-result",
              requestId,
              error:
                error instanceof Error
                  ? error.message.slice(0, 1_000)
                  : "AI问书失败",
            },
            this.runtimeOrigin,
          );
        });
      return;
    }
    if (message?.type === "reader-center:ai-tag-suggest") {
      const { requestId, type: _type, ...request } = message;
      void this.options
        .onAiTagSuggest(request)
        .then((result) => {
          runtimeWindow.postMessage(
            { type: "reader-center:ai-tag-result", requestId, ...result },
            this.runtimeOrigin,
          );
        })
        .catch((error) => {
          runtimeWindow.postMessage(
            {
              type: "reader-center:ai-tag-result",
              requestId,
              error:
                error instanceof Error
                  ? error.message.slice(0, 500)
                  : "AI 标签推荐失败",
            },
            this.runtimeOrigin,
          );
        });
      return;
    }
    if (message?.type !== "reader-center:navigate-library") {
      return;
    }
    this.navigateLibrary();
  }

  setActive(
    active: boolean,
    suspendDelayMs = DEFAULT_BACKGROUND_SUSPEND_DELAY_MS,
  ): HTMLIFrameElement | null {
    this.suspendDelayMs = suspendDelayMs;
    this.clearSuspendTimer();
    if (active) {
      this.active = true;
      this.cancelPendingSuspendSnapshot();
      if (!this.container) {
        return null;
      }
      return this.mount(this.container);
    }

    this.active = false;
    this.reconcileBackgroundSuspend();
    return this.frame;
  }

  dispose(): void {
    this.active = false;
    this.knowledgeCardBridge?.dispose();
    this.unsubscribePlaybackCoordinator?.();
    this.unsubscribePlaybackCoordinator = null;
    this.playbackCoordinator?.releaseOwner(this);
    this.ttsSessions.clear();
    this.clearSuspendTimer();
    this.cancelPendingSuspendSnapshot();
    this.destroyFrame();
    this.container = null;
    if (this.isListening) {
      window.removeEventListener("message", this.runtimeMessageListener);
      window.removeEventListener("resize", this.viewportListener);
      document.removeEventListener("fullscreenchange", this.viewportListener);
      this.isListening = false;
    }
  }

  importFiles(
    frame: HTMLIFrameElement,
    files: ReaderCenterImportFile[],
  ): void {
    const target = frame.contentWindow;
    if (!target) {
      throw new Error("Reader Center frame is unavailable");
    }
    const transfer = files.map((file) => file.data);
    target.postMessage(
      { type: "reader-center-import", files },
      new URL(this.runtimeUrl).origin,
      transfer,
    );
  }

  openAnnotation(bookKey: string, annotationId: string): void {
    const frame = this.setActive(true);
    if (!frame) {
      throw new Error("Reader Center frame is unavailable");
    }
    const publish = (): void => {
      frame.contentWindow?.postMessage(
        {
          type: "reader-center:open-annotation",
          bookKey,
          annotationId,
        },
        this.runtimeOrigin,
      );
    };
    if (frame.dataset.readerCenterReady === "true") {
      publish();
      return;
    }
    frame.addEventListener("load", publish, { once: true });
  }

  private async suspendWithSnapshot(): Promise<void> {
    const frame = this.frame;
    if (!frame || this.playbackCoordinator?.hasLease(this)) {
      return;
    }
    const route = this.captureFrameRoute(frame);
    if (route) {
      this.resumeSession = {
        bookKey: null,
        route,
        position: null,
      };
    }
    await this.requestSuspendSnapshot(frame);
    if (
      this.active ||
      this.frame !== frame ||
      this.playbackCoordinator?.hasLease(this)
    ) {
      return;
    }
    this.destroyFrame();
  }

  private requestSuspendSnapshot(frame: HTMLIFrameElement): Promise<void> {
    const target = frame.contentWindow;
    if (!target) {
      return Promise.resolve();
    }
    this.cancelPendingSuspendSnapshot();
    const requestId = `suspend-${Date.now()}-${++this.suspendSequence}`;
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (this.pendingSuspendSnapshot?.requestId === requestId) {
          this.pendingSuspendSnapshot = null;
        }
        resolve();
      }, SUSPEND_SNAPSHOT_TIMEOUT_MS);
      this.pendingSuspendSnapshot = { frame, requestId, resolve, timeout };
      try {
        target.postMessage(
          { type: "reader-center:prepare-suspend", requestId },
          this.runtimeOrigin,
        );
      } catch {
        clearTimeout(timeout);
        this.pendingSuspendSnapshot = null;
        resolve();
      }
    });
  }

  private cancelPendingSuspendSnapshot(): void {
    const pending = this.pendingSuspendSnapshot;
    if (!pending) {
      return;
    }
    clearTimeout(pending.timeout);
    this.pendingSuspendSnapshot = null;
    pending.resolve();
  }

  private captureFrameRoute(frame: HTMLIFrameElement): string | null {
    try {
      const hash = frame.contentWindow?.location.hash;
      if (hash?.startsWith("#/")) {
        return hash.slice(0, 2_000);
      }
    } catch {
      // Fall back to the last URL assigned to the iframe.
    }
    try {
      const hash = new URL(frame.src).hash;
      return hash.startsWith("#/") ? hash.slice(0, 2_000) : null;
    } catch {
      return null;
    }
  }

  private getResumeUrl(): string {
    const route = this.resumeSession?.route;
    if (!route?.startsWith("#/")) {
      return this.getRuntimeUrl();
    }
    const url = new URL(this.runtimeUrl);
    url.hash = route.slice(1);
    return url.toString();
  }

  private destroyFrame(): void {
    const frame = this.frame;
    this.frame = null;
    if (!frame) {
      return;
    }
    frame.src = "about:blank";
    frame.remove();
  }

  private ensureRuntimeMessageListener(): void {
    if (this.isListening) {
      return;
    }
    window.addEventListener("message", this.runtimeMessageListener);
    window.addEventListener("resize", this.viewportListener);
    document.addEventListener("fullscreenchange", this.viewportListener);
    this.isListening = true;
  }

  private publishViewportInsets(): void {
    const frame = this.frame;
    const target = frame?.contentWindow;
    if (!frame || !target) {
      return;
    }
    const obstructionTop = this.options.getObstructionTop();
    const bottom =
      obstructionTop === null
        ? 0
        : computeBottomInset(
            frame.getBoundingClientRect().bottom,
            obstructionTop,
          );
    target.postMessage(
      { type: "reader-center:viewport-insets", bottom },
      this.runtimeOrigin,
    );
  }

  private reconcileBackgroundSuspend(): void {
    if (this.active || !this.frame) {
      this.clearSuspendTimer();
      return;
    }
    if (this.playbackCoordinator?.hasLease(this)) {
      this.clearSuspendTimer();
      this.cancelPendingSuspendSnapshot();
      return;
    }
    if (this.suspendTimer || this.pendingSuspendSnapshot) {
      return;
    }
    this.suspendTimer = setTimeout(() => {
      this.suspendTimer = null;
      void this.suspendWithSnapshot();
    }, this.suspendDelayMs);
  }

  private clearSuspendTimer(): void {
    if (this.suspendTimer === null) {
      return;
    }
    clearTimeout(this.suspendTimer);
    this.suspendTimer = null;
  }
}
