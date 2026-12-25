import {requestReaderPreferences,type ReaderPreferenceValues} from '../runtime/ReaderPreferences';
import {WeReadInlineViewer,type InlineViewerOptions} from '../weread/WeReadInlineViewer';
import type {WeReadRequest} from '../weread/WeReadProtocol';
import {VaultReaderStateStore} from '../import/VaultReaderStateStore';
import { ItemView, TFile, WorkspaceLeaf } from "obsidian";
import { PRODUCT_NAME } from "../product";
import { VaultAnnotationStore } from "../annotations/VaultAnnotationStore";
import type { VaultBookFile } from "../import/VaultBookStore";
import {VaultBookMetadataStore} from "../import/VaultBookMetadataStore";
import { VaultBookStore } from "../import/VaultBookStore";
import { VaultInventorySync } from "../import/VaultInventorySync";
import { VaultSyncChannel } from "../runtime/VaultSyncChannel";
import { isReaderActivelyUsed, ReaderViewHost } from "./ReaderViewHost";
import type { TtsProvider } from "../tts/TtsProvider";
import type { ReaderPlaybackCoordinator } from "../playback/ReaderPlaybackCoordinator";
import type { KnowledgeCardStoreLike } from "../knowledge/KnowledgeCardHostBridge";
import type {
  KnowledgeCardSuggestion,
  KnowledgeCardSuggestionInput,
} from "../ai/AiKnowledgeCardSuggester";
import type {
  ReaderCenterAiReadingQuery,
  ReaderCenterAiTagRequest,
  ReaderCenterAiTagResult,
} from "../runtime/ReaderCenterProtocol";

declare const window: Window & {
  require(moduleName: "electron"): {
    shell: { openExternal(href: string): Promise<void> };
  };
};

export const READER_CENTER_VIEW_TYPE = "reader-center-view";

export class ReaderCenterView extends ItemView {
  private frame: HTMLIFrameElement | null = null;
  private inlineViewer:WeReadInlineViewer|null=null;
  private host: ReaderViewHost | null = null;
  private readonly bookSync: VaultInventorySync;
  private channel: VaultSyncChannel | null = null;
  private active = false;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private syncing: Promise<void> | null = null;
  private syncPending = false;
  private forcePending = false;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly runtimePath: string,
    private readonly bookStore: VaultBookStore,
    private readonly annotationStore: VaultAnnotationStore,
    private readonly ttsProvider: TtsProvider,
    private readonly playbackCoordinator: ReaderPlaybackCoordinator | null = null,
    private readonly aiTagSuggester: (
      request: ReaderCenterAiTagRequest,
    ) => Promise<ReaderCenterAiTagResult> = async () => {
      throw new Error("AI 标签推荐未配置");
    },
    private readonly aiReaderAssistant: (
      request: ReaderCenterAiReadingQuery,
    ) => Promise<string> = async () => {
      throw new Error("AI问书未配置");
    },
    private readonly getAiReaderStatus: () => { configured: boolean } = () => ({
      configured: false,
    }),
    private readonly openAiSettings: (section?: "weread" | "ai" | "speech" | "advanced" | "general" | "library") => void = () => undefined,
    private readonly knowledgeCardStore: KnowledgeCardStoreLike | null = null,
    private readonly knowledgeCardSuggester: (
      input: KnowledgeCardSuggestionInput,
    ) => Promise<KnowledgeCardSuggestion> = async () => {
      throw new Error("AI 知识卡建议未配置");
    },
    private readonly metadataStore:VaultBookMetadataStore|null=null,
    private readonly readerStateStore:VaultReaderStateStore|null=null,
    private readonly weReadRequest?: (request:WeReadRequest)=>Promise<unknown>,
    private readonly inlineOptions?:Omit<InlineViewerOptions,'mount'|'release'|'notes'>,
  ) {
    super(leaf);
    this.bookSync = new VaultInventorySync(
      () => this.bookStore.listBooks(),
      async (file) => {
        const entry = this.app.vault.getAbstractFileByPath(file.path);
        if (!(entry instanceof TFile)) {
          throw new Error(`Book file is unavailable: ${file.path}`);
        }
        return this.app.vault.readBinary(entry);
      },
      (request) => {
        if (!this.channel) throw new Error("Bookshelf closed");
        return this.channel.request(request);
      },
      async entries=>{
        if(!this.metadataStore)return;
        for(const md5 of new Set(entries.map(e=>e.md5))){
          const metadata=await this.metadataStore.read(md5);
          if(metadata.heads.length){await this.channel!.request({action:"metadata",metadata});await this.metadataStore.syncTagIndex(metadata);}
        }
      },
    );
  }

  async readerPreferences(patch?:ReaderPreferenceValues):Promise<ReaderPreferenceValues> {
    const frame=this.host?.setActive(true);
    if(!frame)throw Error('阅读器尚未就绪，请重试。');
    return requestReaderPreferences(frame,new URL(this.runtimePath).origin,patch);
  }

  openWeReadWorkspace(): void { this.host?.navigateWeRead(); }

  getViewType(): string {
    return READER_CENTER_VIEW_TYPE;
  }

  getDisplayText(): string {
    return PRODUCT_NAME;
  }

  getIcon(): string {
    return "book-open";
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("reader-center-view");
    if(this.inlineOptions)this.inlineViewer=new WeReadInlineViewer(this.contentEl,()=>this.frame,{...this.inlineOptions,mount:view=>this.addChild(view as any),release:view=>this.removeChild(view as any),notes:id=>this.frame?.contentWindow?.postMessage({type:'reader-center:weread-show-notes',bookId:id},new URL(this.runtimePath).origin)});
    this.channel = new VaultSyncChannel(
      () => this.frame,
      new URL(this.runtimePath).origin,
      (force) => this.queueVaultSync(force),
    );
    this.host = new ReaderViewHost(this.runtimePath, {
      onWeReadRequest:async request=>{if(request.action==='inlineLayout'){this.inlineViewer?.setLayout(request.bounds??null);return {};}if(request.action==='inlineClose'){this.inlineViewer?.hide();return {};}if(request.action==='openBook'&&this.inlineViewer){try{await this.inlineViewer.open(request.bookId!);return {};}catch{await this.weReadRequest?.(request);return {message:'已使用独立阅读页打开。'};}}return this.weReadRequest?.(request);},
      openExternal: async (href) => {
        await window.require("electron").shell.openExternal(href);
      },
      onAnnotationUpsert: (annotation) =>
        this.annotationStore.upsert(annotation),
      onAnnotationDelete: (annotation) =>
        this.annotationStore.delete(annotation),
      onPersistBooks: async (files) => {
        await this.bookStore.saveBooks(files);
        this.queueVaultSync();
      },
      onSaveReaderState: async request=>{
        if(!this.readerStateStore)throw Error("阅读同步不可用");
        try{return await this.readerStateStore.save(request);}finally{this.queueVaultSync();}
      },
      onSaveBookMetadata: async request=>{
        if(!this.metadataStore)throw Error("书籍资料同步不可用");
        if(!await this.bookStore.hasBookHash(request.md5))throw Error("原书尚未保存到图书文件夹");
        const record=await this.metadataStore.save(request);
        this.queueVaultSync();
        return record;
      },
      onAiTagSuggest: this.aiTagSuggester,
      onAiReaderAsk: this.aiReaderAssistant,
      getAiReaderStatus: this.getAiReaderStatus,
      onOpenAiSettings: this.openAiSettings,
      onTtsSynthesize: (input) => this.ttsProvider.synthesize(input),
      getTtsVoiceCatalog: () => {
        const catalog = this.ttsProvider.getVoiceCatalog?.();
        if (!catalog) {
          throw new Error("Reader Center TTS voice catalog is unavailable");
        }
        return catalog;
      },
      onTtsVoiceSelect: async (voiceId) => {
        const selection = this.ttsProvider.selectVoice?.(voiceId);
        if (!selection) {
          throw new Error("Reader Center TTS voice selection is unavailable");
        }
        return selection;
      },
      knowledgeCardStore: this.knowledgeCardStore ?? undefined,
      knowledgeSourceLookup: this.knowledgeCardStore
        ? (annotationIds) => this.annotationStore.findByIds(annotationIds)
        : undefined,
      knowledgeCardSuggester: this.knowledgeCardStore
        ? this.knowledgeCardSuggester
        : undefined,
      playbackCoordinator: this.playbackCoordinator ?? undefined,
      getObstructionTop: () => {
        if (document.fullscreenElement) {
          return null;
        }
        const statusBar = document.querySelector<HTMLElement>(".status-bar");
        if (!statusBar) {
          return null;
        }
        const style = window.getComputedStyle(statusBar);
        const rect = statusBar.getBoundingClientRect();
        return style.display === "none" ||
          style.visibility === "hidden" ||
          rect.height <= 0
          ? null
          : rect.top;
      },
    });
    void this.annotationStore.migrateLegacyFiles().catch((error) => {
      console.error("Reader Center could not migrate annotation files", error);
    });
    this.bindFrame(this.host.mount(this.contentEl));
    this.setActive(
      isReaderActivelyUsed(
        this.app.workspace.activeLeaf === this.leaf,
        document.hasFocus(),
        this.containerEl.isShown(),
      ),
    );
  }

  setActive(active: boolean): void {
    const wasActive = this.active;
    this.active = active;
    const frame = this.host?.setActive(active) ?? null;
    if (!active) {this.inlineViewer?.hide();return;}
    if (frame) {
      this.bindFrame(frame);
    }
    if (!wasActive) this.queueVaultSync();
  }

  queueVaultSync(force = false): void {
    this.syncPending = true;
    this.forcePending ||= force;
    if (this.syncing) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      const requestedForce = this.forcePending;
      this.forcePending = false;
      this.syncPending = false;
      void this.syncVaultBooks(requestedForce).catch((error) => {
        console.error("Reader Center bookshelf refresh failed", error);
      });
    }, 500);
  }

  syncVaultBooks(force = false): Promise<void> {
    if (!this.active || !this.channel?.ready) return Promise.resolve();
    if (this.syncing) {
      this.syncPending = true;
      this.forcePending ||= force;
      return this.syncing;
    }
    this.syncing = (async () => {
      await new Promise<void>((resolve) =>
        this.app.workspace.onLayoutReady(resolve),
      );
      if (!this.active || !this.channel?.ready) return;
      this.channel.status(true);
      try {
        if (!this.bookStore.folderAliases.some(folder => this.app.vault.getAbstractFileByPath(folder)))
          throw new Error("Books 文件夹暂不可用，已保留原书架");
        if(this.readerStateStore)await this.channel.request({action:"reader-state",states:await this.readerStateStore.readAll(),phase:"before"});
        await this.bookSync.sync(force);
        if(this.readerStateStore)await this.channel.request({action:"reader-state",states:await this.readerStateStore.readAll(),phase:"after"});
        this.channel?.status(false);
      } catch (error) {
        this.channel?.status(
          false,
          error instanceof Error ? error.message : String(error),
        );
        throw error;
      }
    })().finally(() => {
      this.syncing = null;
      if (this.syncPending && this.active && this.channel?.ready)
        this.queueVaultSync();
    });
    return this.syncing;
  }

  importVaultBook(_file: VaultBookFile): Promise<boolean> {
    this.queueVaultSync();
    return Promise.resolve(true);
  }

  openAnnotation(bookKey: string, annotationId: string): void {
    if (!this.host) {
      throw new Error("Reader Center view is not ready");
    }
    const frame = this.host.setActive(true);
    if (frame) {
      this.bindFrame(frame);
    }
    this.host.openAnnotation(bookKey, annotationId);
  }

  async prepareForDataMove(): Promise<void> { await this.onClose(); }

  async onClose(): Promise<void> {
    await this.inlineViewer?.dispose();this.inlineViewer=null;
    this.active = false;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = null;
    this.syncPending = false;
    this.forcePending = false;
    this.channel?.dispose();
    this.channel = null;
    this.host?.dispose();
    this.contentEl.empty();
    this.frame = null;
    this.host = null;
  }

  private bindFrame(frame: HTMLIFrameElement): void {
    if (this.frame === frame) {
      return;
    }
    this.channel?.reset();
    this.frame = frame;
    frame.addEventListener(
      "load",
      () => {
        frame.dataset.readerCenterReady = "true";
      },
      { once: true },
    );
  }
}
