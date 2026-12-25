import { moveReaderData } from './storage/MoveReaderData';
import { DEFAULT_READER_DATA_FOLDER, normalizeReaderDataFolder, readerDataPaths } from './storage/ReaderDataPaths';
import type {InlineOfficialView} from './weread/WeReadInlineViewer';
import {composeNativeWeReadView,WEREAD_NATIVE_VIEW_TYPE,type NativeOfficialView} from './weread/WeReadNativeContainer';
import {WeReadNativeUnavailableView} from './views/WeReadNativeUnavailableView';
import {WeReadReadingFocus} from './weread/WeReadReadingFocus';
import {normalizeWeReadSecretId} from './weread/WeReadSettings';
import {weReadCoverDataUrl} from './weread/WeReadCover';
import {withWeReadDeadline} from './weread/WeReadDeadline';
import {WeReadLibraryService,trustedWeReadLink} from './weread/WeReadLibraryService';
import type {WeReadRequest} from './weread/WeReadProtocol';
import {VaultReaderStateStore} from './import/VaultReaderStateStore';
import { join } from "node:path";
import { PRODUCT_NAME } from "./product";
import { ensureVaultFolder } from "./import/ensureVaultFolder";
import {
  editorLivePreviewField,
  apiVersion,
  FileSystemAdapter,
  Notice,
  Plugin,
  requestUrl,
  TFile,
  WorkspaceLeaf,
  type View,
} from "obsidian";
import { isBookInBooksFolder, isVaultBooksPath } from "./import/VaultBookImport";
import { createObsidianBookVault } from "./import/ObsidianBookVault";
import {VaultBookMetadataStore} from "./import/VaultBookMetadataStore";
import { VaultBookStore } from "./import/VaultBookStore";
import {createAnnotationEditorExtension} from "./annotations/AnnotationEditorExtension";
import { VaultAnnotationStore } from "./annotations/VaultAnnotationStore";
import { VaultKnowledgeCardStore } from "./knowledge/VaultKnowledgeCardStore";
import { LocalKoodoServer } from "./runtime/LocalKoodoServer";
import {
  ReaderCenterView,
  READER_CENTER_VIEW_TYPE,
} from "./views/ReaderCenterView";
import { isReaderActivelyUsed } from "./views/ReaderViewHost";
import { ReaderPlaybackCoordinator } from "./playback/ReaderPlaybackCoordinator";
import { ReaderPlaybackBar } from "./playback/ReaderPlaybackBar";
import { ReaderCenterSettingTab } from "./settings/ReaderCenterSettingTab";
import {
  summarizeWeReadShelf,
  WeReadOfficialClient,
  type WeReadShelfSummary,
} from "./weread/WeReadOfficialClient";
import {
  DEFAULT_WEREAD_SETTINGS,
  loadWeReadSettings,
  WeReadCredentialStore,
  type WeReadSettings,
} from "./weread/WeReadSettings";

import { loadWeReadPocSettings, type WeReadPocSettings } from './weread/WeReadPocSettings';
import { WeReadPocLauncher, detectWebViewerStatus } from './weread/WeReadPocLauncher';
import { WeReadPocView, WEREAD_POC_VIEW_TYPE } from './views/WeReadPocView';
import { TtsAudioCache } from "./tts/TtsAudioCache";
import { CachedTtsProvider } from "./tts/CachedTtsProvider";
import { DoubaoTtsProvider } from "./tts/DoubaoTtsProvider";
import type { TtsProvider } from "./tts/TtsProvider";
import {
  DEFAULT_DOUBAO_TTS_SETTINGS,
  DoubaoTtsCredentialStore,
  loadDoubaoTtsSettings,
  type DoubaoTtsSettings,
} from "./tts/DoubaoTtsSettings";
import { askReaderAssistant } from "./ai/AiReaderService";
import { suggestKnowledgeCard } from "./ai/AiKnowledgeCardSuggester";
import {
  AiReaderCredentialStore,
  aiReaderNeedsApiKey,
  DEFAULT_AI_READER_SETTINGS,
  loadAiReaderSettings,
  type AiReaderSettings,
} from "./ai/AiReaderSettings";
import { suggestAnnotationTags } from "./ai/AiTagSuggester";
import {
  AiTagCredentialStore,
  DEFAULT_AI_TAG_SETTINGS,
  loadAiTagSettings,
  type AiTagSettings,
} from "./ai/AiTagSettings";
import {
  DEFAULT_RECOMMENDATION_POLICY,
  loadKnowledgeTagRegistry,
  type KnowledgeTagRegistry,
} from "./ai/RecommendationGovernance";

export default class ReaderCenterPlugin extends Plugin {
  private koodoServer: LocalKoodoServer | null = null;
  private windowFocusTimer: number | null = null;
  private metadataStore!: VaultBookMetadataStore;
  private readerStateStore!:VaultReaderStateStore;
  private weReadLinkStore!:VaultReaderStateStore;
  private bookStore: VaultBookStore | null = null;
  private weReadSettings: WeReadSettings = { ...DEFAULT_WEREAD_SETTINGS };
  private weReadPocSettings = loadWeReadPocSettings(null);
  private readonly weReadCoverCache = new Map<string,string>();
  private weReadCoverQueue: Promise<void> = Promise.resolve();
  private weReadLibrary: WeReadLibraryService | null = null;
  private readonly weReadPageLaunchers = new Set<WeReadPocLauncher>();
  private weReadRuntimeActive = false;
  private weReadPocLauncher: WeReadPocLauncher | null = null;
  private weReadCredentials: WeReadCredentialStore | null = null;
  private weReadClient: WeReadOfficialClient | null = null;
  private annotationStore: VaultAnnotationStore | null = null;
  private knowledgeCardStore: VaultKnowledgeCardStore | null = null;
  private dataFolder = DEFAULT_READER_DATA_FOLDER;
  private movingDataFolder = false;
  private pluginData: Record<string, unknown> = {};
  private doubaoTtsSettings: DoubaoTtsSettings = { ...DEFAULT_DOUBAO_TTS_SETTINGS };
  private doubaoTtsCredentials: DoubaoTtsCredentialStore | null = null;
  private ttsAudioCache: TtsAudioCache | null = null;
  private aiTagSettings: AiTagSettings = { ...DEFAULT_AI_TAG_SETTINGS };
  private aiTagCredentials: AiTagCredentialStore | null = null;
  private aiReaderSettings: AiReaderSettings = { ...DEFAULT_AI_READER_SETTINGS };
  private aiReaderCredentials: AiReaderCredentialStore | null = null;
  private aiTagRegistry: KnowledgeTagRegistry = loadKnowledgeTagRegistry(null);
  private doubaoTtsProvider: TtsProvider | null = null;
  private ttsProvider: TtsProvider | null = null;
  private readonly playbackCoordinator = new ReaderPlaybackCoordinator();
  private playbackBar: ReaderPlaybackBar | null = null;

  async onload(): Promise<void> {
    this.registerEditorExtension(createAnnotationEditorExtension(state=>state.field(editorLivePreviewField,false)===true));
    const loadedData: unknown = await this.loadData();
    this.pluginData =
      loadedData && typeof loadedData === "object" && !Array.isArray(loadedData)
        ? { ...(loadedData as Record<string, unknown>) }
        : {};
    this.dataFolder = normalizeReaderDataFolder(this.pluginData.readerDataFolder ?? DEFAULT_READER_DATA_FOLDER);
    this.weReadSettings = loadWeReadSettings(this.pluginData);
    this.weReadPocSettings = loadWeReadPocSettings(this.pluginData);
    this.weReadRuntimeActive = true;
    this.weReadPocLauncher = new WeReadPocLauncher({
      getSettings: () => this.getWeReadPocSettings(),
      getWebViewerStatus: () => detectWebViewerStatus(this.app),
      openWebViewer: (url,signal) => this.openWeReadWebViewer(url,signal),
      openBrowser: async url => {
        const electron = require('electron') as { shell: { openExternal(url: string): Promise<void> } };
        await electron.shell.openExternal(url);
      },
    });
    this.registerView(WEREAD_POC_VIEW_TYPE, leaf => new WeReadPocView(leaf, {
      isEnabled: () => this.weReadPocSettings.enabled,
      isExperimentalWebViewerEnabled: () => this.weReadPocSettings.experimentalWebViewer,
      getWebViewerStatus: () => detectWebViewerStatus(this.app),
      environment: `Obsidian API ${apiVersion}`,
      openShelf: () => this.weReadPocLauncher!.openShelf(),
      openBrowser: () => this.weReadPocLauncher!.openBrowser(),
    }));
    this.registerView(WEREAD_NATIVE_VIEW_TYPE, leaf=>{
      // Experimental private factory, guarded at this single boundary.
      const factory=(this.app as unknown as {viewRegistry?:{viewByType?:Record<string,(leaf:WorkspaceLeaf)=>View>}}).viewRegistry?.viewByType?.webviewer;
      if(!this.weReadPocSettings.experimentalWebViewer||detectWebViewerStatus(this.app)!=='enabled'||typeof factory!=='function')return new WeReadNativeUnavailableView(leaf);
      try{return composeNativeWeReadView(factory(leaf) as unknown as NativeOfficialView,{
        books:()=>this.weReadLibrary?.snapshot().books??[],
        preview:id=>this.handleWeReadRequest({action:'previewNotes',bookId:id}) as Promise<{items:Array<{quote?:string;note?:string;chapter?:string}>}>,
        cover:id=>this.getWeReadCover(id),
        exit:()=>{this.weReadReadingFocus.restore();leaf.detach();void this.openWeReadWorkspace();},
      }) as unknown as View;}catch{return new WeReadNativeUnavailableView(leaf);}
    });
    this.doubaoTtsSettings = loadDoubaoTtsSettings(this.pluginData);
    this.aiTagSettings = loadAiTagSettings(this.pluginData);
    this.aiReaderSettings = loadAiReaderSettings(this.pluginData);
    this.aiTagRegistry = loadKnowledgeTagRegistry(this.pluginData);
    if (!("aiTagRegistry" in this.pluginData)) {
      this.pluginData = {
        ...this.pluginData,
        aiTagRegistry: this.aiTagRegistry,
      };
      await this.saveData(this.pluginData);
    }
    const persistedDoubao = this.pluginData.doubaoTts;
    if (
      !persistedDoubao ||
      typeof persistedDoubao !== "object" ||
      Array.isArray(persistedDoubao) ||
      !Array.isArray((persistedDoubao as Record<string, unknown>).voices)
    ) {
      this.pluginData = {
        ...this.pluginData,
        doubaoTts: {
          ...this.doubaoTtsSettings,
          voices: this.doubaoTtsSettings.voices.map((voice) => ({ ...voice })),
        },
      };
      await this.saveData(this.pluginData);
    }
    this.doubaoTtsCredentials = new DoubaoTtsCredentialStore(this.app.secretStorage);
    this.aiTagCredentials = new AiTagCredentialStore(this.app.secretStorage);
    this.aiReaderCredentials = new AiReaderCredentialStore(this.app.secretStorage);
    this.weReadCredentials = new WeReadCredentialStore(this.app.secretStorage,()=>this.getWeReadSecretId());
    this.weReadClient = new WeReadOfficialClient({
      getApiKey: () => this.weReadCredentials?.getApiKey() ?? null,
      request: async (request) => {
        const response = await requestUrl({ ...request, throw: false });
        return { status: response.status, text: response.text };
      },
    });
    this.readerSettingsTab = new ReaderCenterSettingTab(this.app, this);
    this.addSettingTab(this.readerSettingsTab);
    const pluginDir = this.manifest.dir;
    if (!pluginDir) {
      throw new Error("Reader Center plugin directory is unavailable");
    }
    if (!(this.app.vault.adapter instanceof FileSystemAdapter)) {
      throw new Error("Reader Center requires an Obsidian filesystem vault");
    }
    this.ttsAudioCache = new TtsAudioCache(
      join(this.app.vault.adapter.getBasePath(), pluginDir, "tts-cache"),
    );
    const doubaoProvider = new DoubaoTtsProvider({
      getApiKey: () => this.doubaoTtsCredentials?.getApiKey() ?? null,
      getSettings: () => ({ ...this.doubaoTtsSettings }),
      setSpeaker: async (speaker) => {
        await this.updateDoubaoTtsSettings({ speaker });
      },
      request: async (request) => {
        const response = await requestUrl({
          url: request.url,
          method: request.method,
          headers: request.headers,
          body: request.body,
          throw: false,
        });
        return { status: response.status, text: response.text };
      },
    });
    this.doubaoTtsProvider = doubaoProvider;
    this.ttsProvider = new CachedTtsProvider({
      upstream: doubaoProvider,
      cache: this.ttsAudioCache,
      getCacheEnabled: () => this.doubaoTtsSettings.cacheEnabled,
      getKeyParameters: (input) => ({
        provider: "doubao",
        resourceId: this.doubaoTtsSettings.resourceId,
        speaker: this.doubaoTtsSettings.speaker,
        speechRate: input.speechRate,
        text: input.text,
      }),
    });
    const textVault = {
      getAbstractFileByPath: (path: string) =>
        this.app.vault.getAbstractFileByPath(path),
      getMarkdownFiles: () => this.app.vault.getMarkdownFiles(),
      createFolder: (path: string) => ensureVaultFolder(this.app.vault, path),
      read: async (file: { path: string }) => {
        const entry = this.app.vault.getAbstractFileByPath(file.path);
        if (!(entry instanceof TFile)) {
          throw new Error(`Reader Center file is unavailable: ${file.path}`);
        }
        return this.app.vault.read(entry);
      },
      create: (path: string, data: string) => this.app.vault.create(path, data),
      modify: async (file: { path: string }, data: string) => {
        const entry = this.app.vault.getAbstractFileByPath(file.path);
        if (!(entry instanceof TFile)) {
          throw new Error(`Reader Center file is unavailable: ${file.path}`);
        }
        await this.app.vault.modify(entry, data);
      },
      rename: async (file: { path: string }, path: string) => {
        const entry=this.app.vault.getAbstractFileByPath(file.path);
        if(!(entry instanceof TFile))throw new Error(`Reader Center file is unavailable: ${file.path}`);
        const oldName=entry.basename;
        await this.app.fileManager.processFrontMatter(entry,frontmatter=>{
          const value=frontmatter.aliases;
          if(value!==undefined&&!Array.isArray(value)&&typeof value!=='string')return;
          const aliases=Array.isArray(value)?value:typeof value==='string'?[value]:[];
          if(!aliases.includes(oldName))frontmatter.aliases=[...aliases,oldName];
        });
        await this.app.fileManager.renameFile(entry,path);
      },
      delete: async (file: { path: string }) => {
        const entry = this.app.vault.getAbstractFileByPath(file.path);
        if (!(entry instanceof TFile)) {
          throw new Error(`Reader Center file is unavailable: ${file.path}`);
        }
        await this.app.vault.delete(entry);
      },
    };
    this.readerStateStore=new VaultReaderStateStore({...textVault,getFiles:()=>this.app.vault.getFiles()},readerDataPaths(this.dataFolder).state);
    this.weReadLinkStore=new VaultReaderStateStore({...textVault,getFiles:()=>this.app.vault.getFiles()},readerDataPaths(this.dataFolder).weReadLinks);
    this.metadataStore=new VaultBookMetadataStore({...textVault,getFiles:()=>this.app.vault.getFiles()},this.dataFolder);
    this.annotationStore = new VaultAnnotationStore(textVault,this.dataFolder);
    this.weReadLibrary = new WeReadLibraryService({client:this.weReadClient!,annotations:this.annotationStore,initialCache:this.pluginData.weReadLibraryCache,saveCache:async cache=>{this.pluginData={...this.pluginData,weReadLibraryCache:cache};await this.saveData(this.pluginData);}});
    this.knowledgeCardStore = new VaultKnowledgeCardStore(textVault,this.dataFolder);
    void this.annotationStore.migrateLegacyFiles().catch((error) => {
      console.error("Reader Center could not migrate annotation files", error);
    });
    this.bookStore = new VaultBookStore(createObsidianBookVault(this.app.vault),this.dataFolder);
    await this.bookStore.ensureFolder();
    const runtimeRoot = join(
      this.app.vault.adapter.getBasePath(),
      pluginDir,
      "koodo-build",
    );
    this.koodoServer = new LocalKoodoServer(runtimeRoot);
    const runtimeUrl = await this.koodoServer.start();

    this.registerView(
      READER_CENTER_VIEW_TYPE,
      (leaf) => {
        if (!this.bookStore) {
          throw new Error("Reader Center book store is unavailable");
        }
        if (!this.annotationStore) {
          throw new Error("Reader Center annotation store is unavailable");
        }
        if (!this.knowledgeCardStore) {
          throw new Error("Reader Center knowledge card store is unavailable");
        }
        if (!this.ttsProvider) {
          throw new Error("Reader Center TTS provider is unavailable");
        }
        return new ReaderCenterView(
          leaf,
          runtimeUrl,
          this.bookStore,
          this.annotationStore,
          this.ttsProvider,
          this.playbackCoordinator,
          async (request) => {
            if (!this.aiTagSettings.model) {
              throw new Error("请到 Obsidian 设置 → Reader Center → AI 标签推荐完成配置");
            }
            return suggestAnnotationTags({
              ...request,
              ...this.aiTagSettings,
              apiKey: this.aiTagCredentials?.getApiKey() ?? "",
              registry: this.aiTagRegistry,
              policy: DEFAULT_RECOMMENDATION_POLICY,
              compatibilityMode: this.aiTagSettings.compatibilityMode,
            });
          },
          async (request) => {
            if (!this.aiReaderSettings.model.trim()) {
              throw new Error("请到 Obsidian 设置 → Reader Center → AI问书 · 阅读助手完成配置");
            }
            return askReaderAssistant({
              input: request,
              ...this.aiReaderSettings,
              apiKey: this.aiReaderCredentials?.getApiKey() ?? "",
            });
          },
          () => ({
            configured: Boolean(this.aiReaderSettings.model.trim()) &&
              (!aiReaderNeedsApiKey(new URL(this.aiReaderSettings.endpoint)) || Boolean(this.getAiReaderApiKey())),
          }),
          (section) => this.openAiReaderSettings(section),
          this.knowledgeCardStore,
          async (input) => {
            if (!this.aiReaderSettings.model.trim()) {
              throw new Error("请到 Obsidian 设置 → Reader Center → AI问书 · 阅读助手完成配置");
            }
            return suggestKnowledgeCard({
              input,
              ...this.aiReaderSettings,
              apiKey: this.aiReaderCredentials?.getApiKey() ?? "",
            });
          },
          this.metadataStore,
          this.readerStateStore,
          request=>this.handleWeReadRequest(request),
          {
            create:()=>{
              const factory=(this.app as unknown as {viewRegistry?:{viewByType?:Record<string,(leaf:WorkspaceLeaf)=>View>}}).viewRegistry?.viewByType?.webviewer;
              if(!this.weReadPocSettings.experimentalWebViewer||detectWebViewerStatus(this.app)!=='enabled'||!factory)throw Error('原生阅读不可用。');
              return factory(leaf) as unknown as InlineOfficialView;
            },
            resolve:id=>{if(!this.weReadSettings.enabled||!this.weReadLibrary)throw Error('请先连接微信读书。');const link=this.weReadLibrary.link(id);const url=trustedWeReadLink(link?.href);if(!url)throw Error('没有可用的官方网页链接。');return {url,title:this.weReadLibrary.snapshot().books.find(book=>book.bookId===id)?.title??'微信读书'};},
            browser:id=>{void this.handleWeReadRequest({action:'openBookBrowser',bookId:id}).catch(()=>new Notice('浏览器打开失败，请重试。'));},
          },
        );
      },
    );
    const playbackStatusItem = this.addStatusBarItem();
    playbackStatusItem.classList.add("reader-center-playback-status-item");
    this.playbackBar = new ReaderPlaybackBar({
      coordinator: this.playbackCoordinator,
      isReaderActive: () =>
        this.app.workspace.activeLeaf?.view.getViewType() ===
        READER_CENTER_VIEW_TYPE,
      revealReader: async () => {
        await this.activateReaderCenter();
      },
      root: playbackStatusItem,
    });
    this.register(() => {
      this.playbackBar?.dispose();
      this.playbackBar = null;
    });
    this.registerEvent(
      this.app.vault.on("create", (entry) => {
        if (entry instanceof TFile) this.syncOpenReaderBook(entry);
        this.refreshReadersForPath(entry.path);
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (entry, oldPath) => {
        this.refreshReadersForPath(entry.path);
        this.refreshReadersForPath(oldPath);
      }),
    );
    this.registerEvent(this.app.vault.on("modify", entry => this.refreshReadersForPath(entry.path)));
    this.registerEvent(this.app.vault.on("delete", entry => this.refreshReadersForPath(entry.path)));
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.syncReaderActivity();
      }),
    );
    this.registerEvent(this.app.workspace.on("layout-change", () => {
      this.syncReaderActivity();
      this.weReadReadingFocus.reconcile();
    }));
    this.registerEvent(this.app.workspace.on("active-leaf-change", leaf=>{if(this.weReadReadingFocus.active&&leaf!==this.weReadReadingLeaf)this.weReadReadingFocus.restore();}));
    this.registerDomEvent(window, "focus", () => {
      this.queueWindowFocusCheck();
    });
    this.registerDomEvent(window, "blur", () => {
      this.queueWindowFocusCheck();
    });
    this.register(() => {
      if (this.windowFocusTimer !== null) {
        window.clearTimeout(this.windowFocusTimer);
        this.windowFocusTimer = null;
      }
    });

    this.addRibbonIcon("book-open", `打开 ${PRODUCT_NAME}`, () => {
      void this.activateReaderCenter();
    });
    this.addCommand({
      id: "open-reader-center",
      name: `打开 ${PRODUCT_NAME}`,
      callback: () => {
        void this.activateReaderCenter();
      },
    });
    this.addCommand({
      id: 'open-weread-poc',
      name: '打开微信读书 PoC',
      checkCallback: checking => {
        if (!this.weReadPocSettings.enabled) return false;
        if (!checking) void this.openWeReadPoc().catch(() => new Notice('无法打开微信读书验证页面，请重试。'));
        return true;
      },
    });
    this.addCommand({
      id: "test-weread-connection",
      name: "测试微信读书连接",
      callback: () => {
        void this.testWeReadConnection()
          .then((summary) => {
            new Notice(`微信读书连接成功，共 ${summary.total} 个书架条目`);
          })
          .catch((error) => {
            new Notice(
              error instanceof Error ? error.message : "微信读书连接失败",
            );
          });
      },
    });
    this.addCommand({id:'open-weread-native-prototype',name:'打开微信读书原生容器原型',callback:()=>{void this.openWeReadNativePrototype().catch(error=>new Notice(error instanceof Error?error.message:'原型打开失败，请使用稳定入口。'));}});
    this.addCommand({id:'sync-weread-notes-to-local',name:'预览微信读书笔记',callback:()=>{void this.openWeReadWorkspace().catch(()=>new Notice('无法打开微信读书页面，请重试。'));}});
    this.registerObsidianProtocolHandler("reader-center", (parameters) => {
      const bookKey = parameters.bookKey;
      const annotationId = parameters.annotationId;
      if (
        typeof bookKey !== "string" ||
        !bookKey ||
        bookKey.length > 300 ||
        typeof annotationId !== "string" ||
        !annotationId ||
        annotationId.length > 200
      ) {
        return;
      }
      void this.openAnnotation(bookKey, annotationId);
    });
    this.addCommand({
      id: "import-vault-books-into-koodo",
      name: "同步 Books 文件夹到书架",
      callback: () => {
        void this.importVaultBooks();
      },
    });
  }

  onunload(): void {
    this.weReadReadingFocus.dispose();
    this.app.workspace.detachLeavesOfType(WEREAD_NATIVE_VIEW_TYPE);
    this.weReadRuntimeActive = false;
    this.weReadLibrary?.clear();
    for(const launcher of this.weReadPageLaunchers)launcher.dispose();
    this.weReadPageLaunchers.clear();
    this.weReadPocLauncher?.dispose();
    this.app.workspace.detachLeavesOfType(WEREAD_POC_VIEW_TYPE);
    this.app.workspace.detachLeavesOfType(READER_CENTER_VIEW_TYPE);
    this.playbackBar?.dispose();
    this.playbackBar = null;
    this.playbackCoordinator.dispose();
    void this.koodoServer?.stop();
    this.koodoServer = null;
    this.bookStore = null;
    this.annotationStore = null;
    this.knowledgeCardStore = null;
    this.weReadClient = null;
    this.weReadCredentials = null;
    this.doubaoTtsCredentials = null;
    this.aiTagCredentials = null;
    this.aiReaderCredentials = null;
    this.doubaoTtsProvider = null;
    this.ttsProvider = null;
    this.ttsAudioCache = null;
  }

  getReaderDataFolder(): string { return this.dataFolder; }

  async moveReaderDataFolder(value: string): Promise<void> {
    const target = normalizeReaderDataFolder(value);
    if (target === this.dataFolder) return;
    if (this.movingDataFolder) throw new Error('数据文件夹正在移动，请稍候');
    const source = this.dataFolder;
    // Check before closing the reader, then recheck inside the migration.
    if (this.app.vault.getAbstractFileByPath(target) || await this.app.vault.adapter.exists(target)) throw new Error('目标文件夹已存在，不会合并或覆盖');
    this.movingDataFolder = true;
    const manager = (this.app as any).plugins;
    const stores = [this.bookStore, this.annotationStore, this.knowledgeCardStore, this.metadataStore, this.readerStateStore, this.weReadLinkStore];
    const wasOpen = this.app.workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE).length > 0;
    let disabled = false;
    try {
      // Dispose message sources before waiting for all accepted writes.
      for (const leaf of this.app.workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)) await (leaf.view as ReaderCenterView).prepareForDataMove();
      stores.forEach(store => store?.pauseWrites());
      await manager.disablePlugin(this.manifest.id);
      disabled = true;
      await Promise.all(stores.map(store => store?.settled()));
      await moveReaderData(source, target, {
        exists: path => !!this.app.vault.getAbstractFileByPath(path),
        createFolder: path => ensureVaultFolder(this.app.vault, path),
        rename: async (from, to) => {
          const entry = this.app.vault.getAbstractFileByPath(from);
          if (!entry) throw new Error('数据文件夹不可用');
          if (await this.app.vault.adapter.exists(to)) throw new Error('目标文件夹已存在，不会覆盖');
          const configVault = this.app.vault as any;
          const previous = configVault.getConfig('alwaysUpdateLinks');
          try {
            configVault.setConfig('alwaysUpdateLinks', true);
            await this.app.fileManager.renameFile(entry, to);
          } finally { configVault.setConfig('alwaysUpdateLinks', previous); }
        },
        saveRoot: async root => {
          const latest = await this.loadData();
          await this.saveData({ ...(latest || {}), readerDataFolder: root });
        },
      });
    } finally {
      this.movingDataFolder = false;
      if (disabled) {
        await manager.enablePlugin(this.manifest.id);
        if (wasOpen) (this.app as any).commands.executeCommandById('reader-center:open-reader-center');
      }
    }
  }

  async testDoubaoTtsConnection(): Promise<ArrayBuffer> {
    if (!this.doubaoTtsProvider) throw new Error("豆包语音服务尚未就绪");
    const result = await this.doubaoTtsProvider.synthesize({
      text: "欢迎使用 Lucas Reader OS 高品质朗读。",
      speechRate: 0,
      sessionId: "settings-test",
    });
    return result.audio;
  }

  async clearDoubaoTtsCache(): Promise<void> {
    if (!this.ttsAudioCache) return;
    await this.ttsAudioCache.clear();
  }

  getAiReaderApiKey(): string | null {
    return this.aiReaderCredentials?.getApiKey() ?? null;
  }

  setAiReaderApiKey(value: string): void {
    if (!this.aiReaderCredentials) throw new Error("AI问书密钥库尚未就绪");
    this.aiReaderCredentials.setApiKey(value);
  }

  getAiReaderSettings(): AiReaderSettings {
    return { ...this.aiReaderSettings };
  }

  async updateAiReaderSettings(patch: Partial<AiReaderSettings>): Promise<void> {
    this.aiReaderSettings = loadAiReaderSettings({
      aiReader: { ...this.aiReaderSettings, ...patch },
    });
    this.pluginData = { ...this.pluginData, aiReader: this.aiReaderSettings };
    await this.saveData(this.pluginData);
  }

  async testAiReaderConnection(): Promise<string> {
    if (!this.aiReaderSettings.model.trim()) {
      throw new Error("请先填写 AI问书模型");
    }
    return askReaderAssistant({
      input: {
        bookKey: "settings-test",
        bookTitle: "连接测试",
        chapter: "连接测试",
        question: "请只回复：连接成功",
        selectedText: "",
        context: "这是 Reader OS AI问书连接测试。",
        history: [],
      },
      ...this.aiReaderSettings,
      apiKey: this.aiReaderCredentials?.getApiKey() ?? "",
    });
  }

  async readerPreferences(patch?:Record<string,string>):Promise<Record<string,string>> {
    let leaf=this.app.workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)[0];
    if(!leaf){leaf=this.app.workspace.getLeaf('tab');await leaf.setViewState({type:READER_CENTER_VIEW_TYPE,active:false});}
    if(!(leaf.view instanceof ReaderCenterView))throw Error('阅读器尚未就绪');
    return leaf.view.readerPreferences(patch);
  }

  private readerSettingsTab?: ReaderCenterSettingTab;

  private openAiReaderSettings(section: "weread" | "ai" | "speech" | "advanced" | "general" | "library" = "ai"): void {
    this.readerSettingsTab?.selectSection(section);
    const setting = (this.app as unknown as {
      setting?: { open(): void; openTabById(id: string): void };
    }).setting;
    setting?.open();
    setting?.openTabById(this.manifest.id);
  }

  getAiTagApiKey(): string | null {
    return this.aiTagCredentials?.getApiKey() ?? null;
  }

  setAiTagApiKey(value: string): void {
    if (!this.aiTagCredentials) throw new Error("AI 标签密钥库尚未就绪");
    this.aiTagCredentials.setApiKey(value);
  }

  getAiTagSettings(): AiTagSettings {
    return { ...this.aiTagSettings };
  }

  getAiTagRegistryStats(): { active: number; candidate: number } {
    return {
      active: this.aiTagRegistry.tags.filter(
        (tag) => tag.status === "ACTIVE" && tag.kind === "knowledge",
      ).length,
      candidate: this.aiTagRegistry.tags.filter(
        (tag) => tag.status === "CANDIDATE",
      ).length,
    };
  }

  async updateAiTagSettings(patch: Partial<AiTagSettings>): Promise<void> {
    this.aiTagSettings = { ...this.aiTagSettings, ...patch };
    this.pluginData = { ...this.pluginData, aiTags: this.aiTagSettings };
    await this.saveData(this.pluginData);
  }

  getDoubaoTtsApiKey(): string | null {
    return this.doubaoTtsCredentials?.getApiKey() ?? null;
  }

  setDoubaoTtsApiKey(value: string): void {
    if (!this.doubaoTtsCredentials) {
      throw new Error("豆包语音密钥库尚未就绪");
    }
    this.doubaoTtsCredentials.setApiKey(value);
  }

  getDoubaoTtsSettings(): DoubaoTtsSettings {
    return {
      ...this.doubaoTtsSettings,
      voices: this.doubaoTtsSettings.voices.map((voice) => ({ ...voice })),
    };
  }

  async updateDoubaoTtsSettings(
    patch: Partial<DoubaoTtsSettings>,
  ): Promise<void> {
    this.doubaoTtsSettings = loadDoubaoTtsSettings({
      doubaoTts: {
        ...this.doubaoTtsSettings,
        ...patch,
        voices: (patch.voices ?? this.doubaoTtsSettings.voices).map(
          (voice) => ({ ...voice }),
        ),
      },
    });
    this.pluginData = {
      ...this.pluginData,
      doubaoTts: this.doubaoTtsSettings,
    };
    await this.saveData(this.pluginData);
  }

  getWeReadPocSettings(): WeReadPocSettings {
    return { ...this.weReadPocSettings };
  }

  async updateWeReadPocSettings(patch: Partial<WeReadPocSettings>): Promise<void> {
    this.weReadPocSettings = loadWeReadPocSettings({ weReadPoc: { ...this.weReadPocSettings, ...patch } });
    this.pluginData = { ...this.pluginData, weReadPoc: this.weReadPocSettings };
    // Stop remote frames immediately, even if saving preferences subsequently fails.
    this.app.workspace.detachLeavesOfType(WEREAD_POC_VIEW_TYPE);
    await this.saveData(this.pluginData);
  }

  async openWeReadPoc(): Promise<void> {
    if (!this.weReadPocSettings.enabled) { new Notice('请先在 Reader OS 插件设置中开启微信读书 PoC。'); return; }
    const leaf = this.app.workspace.getLeavesOfType(WEREAD_POC_VIEW_TYPE)[0] ?? this.app.workspace.getLeaf('tab');
    if (leaf.view.getViewType() !== WEREAD_POC_VIEW_TYPE) await leaf.setViewState({ type: WEREAD_POC_VIEW_TYPE, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  private weReadReadingLeaf: WorkspaceLeaf | null = null;
  private readonly weReadReadingFocus=new WeReadReadingFocus();

  private async openWeReadWebViewer(url:string,signal:AbortSignal,split=false):Promise<boolean>{
        // PRIVATE view type, observed in Obsidian's bundled implementation.
        // Explicit opt-in only; never register it ourselves or enable the core plugin.
        const workspace=this.app.workspace;
        const anchor=split?workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)[0]:undefined;
        const readingLeaves=workspace.getLeavesOfType('webviewer');
        const knownLinks=new Set(this.weReadLibrary?.snapshot().books.flatMap(book=>[book.readerLink,book.deepLink].filter((href):href is string=>!!href))??[]);
        const candidate=split?((this.weReadReadingLeaf&&readingLeaves.includes(this.weReadReadingLeaf)?this.weReadReadingLeaf:null)??readingLeaves.find(candidate=>{const href=candidate.getViewState().state?.url;return typeof href==='string'&&(href===url||knownLinks.has(href));})):undefined;
        const existing=candidate&&candidate.parent!==anchor?.parent?candidate:undefined;
        const leaf=existing??(anchor?workspace.createLeafBySplit(anchor,'vertical'):workspace.getLeaf('tab'));
        let opened = false;
        const cancel = () => leaf.detach();
        signal.addEventListener('abort', cancel, { once: true });
        try {
          await leaf.setViewState({ type: 'webviewer', active: true, state: { url } });
          if (signal.aborted || !this.weReadRuntimeActive || leaf.view.getViewType() !== 'webviewer') return false;
          await this.app.workspace.revealLeaf(leaf);
          if (signal.aborted) return false;
          opened = true;
          if(split){
            if(candidate&&candidate!==leaf)candidate.detach();
            this.weReadReadingLeaf=leaf;
            const anchorPane=anchor?.view.containerEl.closest<HTMLElement>(".workspace-tabs");
            const readingPane=leaf.view.containerEl.closest<HTMLElement>(".workspace-tabs");
            if(anchorPane&&readingPane)this.weReadReadingFocus.enter(anchorPane,readingPane,()=>{void workspace.revealLeaf(anchor!);},()=>{this.syncReaderActivity();if(anchor?.view instanceof ReaderCenterView)anchor.view.openWeReadWorkspace();});
          }
          return true;
        } finally {
          signal.removeEventListener('abort', cancel);
          if (!opened) leaf.detach();
        }

  }

  private async openWeReadPage(href:string,browser=false):Promise<unknown>{
    if(new URL(href).protocol==='weread:'){const electron=require('electron') as {shell:{openExternal(url:string):Promise<void>}};await electron.shell.openExternal(href);return {message:'已请求微信读书客户端打开官方详情链接。'};}

    const launcher=new WeReadPocLauncher({targetUrl:href,getSettings:()=>({enabled:this.weReadRuntimeActive,experimentalWebViewer:true}),getWebViewerStatus:()=>detectWebViewerStatus(this.app),openWebViewer:(url,signal)=>this.openWeReadWebViewer(url,signal,true),openBrowser:async url=>{const electron=require('electron') as {shell:{openExternal(url:string):Promise<void>}};await electron.shell.openExternal(url);}});
    this.weReadPageLaunchers.add(launcher);try{const result=await (browser?launcher.openBrowser():launcher.openShelf());return result.route==='web-viewer'?{...result,message:'已打开官方阅读并自动展开；顶部可返回书架或恢复分屏。'}:result;}finally{this.weReadPageLaunchers.delete(launcher);launcher.dispose();}
  }

  private async getWeReadCover(id:string):Promise<{dataUrl:string|null}>{
    const href=this.weReadLibrary?.coverUrl(id);if(!href)return {dataUrl:null};
    const url=new URL(href);if(!/(?:^|\.)(?:qq\.com|qpic\.cn|gtimg\.com|myqcloud\.com)$/.test(url.hostname))return {dataUrl:null};
    const cached=this.weReadCoverCache.get(href);if(cached)return {dataUrl:cached};
    let dataUrl:string|null=null;
    const task=this.weReadCoverQueue.catch(()=>undefined).then(async()=>{
      if(!this.weReadRuntimeActive||!this.weReadSettings.enabled)return;
      const existing=this.weReadCoverCache.get(href);if(existing){dataUrl=existing;return;}
      const response=await withWeReadDeadline(requestUrl({url:href,method:'GET',throw:false}));
      dataUrl=weReadCoverDataUrl(response.status,response.headers['content-type']||'',response.arrayBuffer);
      if(!dataUrl||!this.weReadRuntimeActive||!this.weReadSettings.enabled)return;
      if(this.weReadCoverCache.size>=80)this.weReadCoverCache.delete(this.weReadCoverCache.keys().next().value!);
      this.weReadCoverCache.set(href,dataUrl);
    });
    this.weReadCoverQueue=task;await task;return {dataUrl};
  }

  getWeReadSecretId():string { return this.weReadSettings.apiKeySecretId??'reader-center-weread-api-key'; }
  async setWeReadSecretId(id:string):Promise<void>{
    const nextId=normalizeWeReadSecretId(id);
    if(nextId===this.getWeReadSecretId())return;
    this.weReadSettings={...this.weReadSettings,apiKeySecretId:nextId};
    this.weReadLibrary?.clear();
    this.weReadCoverCache.clear();
    this.pluginData={...this.pluginData,weRead:this.weReadSettings,weReadLibraryCache:this.weReadLibrary?.snapshot()};await this.saveData(this.pluginData);
  }
  async disconnectWeRead():Promise<void>{await this.setWeReadEnabled(false);await this.setWeReadSecretId('');}
  private async handleWeReadRequest(request:WeReadRequest):Promise<unknown>{
    const library=this.weReadLibrary;if(!library)throw Error('微信读书服务尚未就绪。');
    const status=()=>({enabled:this.weReadSettings.enabled,configured:!!this.getWeReadApiKey(),cache:library.snapshot()});
    if(request.action==='status')return status();
    if(request.action==='localLinks'||request.action==='linkLocalBook'||request.action==='autoLinkLocalBook'||request.action==='syncLocalNotes'){
      const states=(await this.weReadLinkStore.readAll()).filter(s=>s.entity.startsWith('weread-link:'));
      const snapshot=states.find(s=>s.entity==='weread-link:'+request.localMd5);
      if(request.action!=='linkLocalBook'&&snapshot&&snapshot.heads.length!==1)throw Error('图书关联存在并发修改，请先确认关联版本。');
      if(request.action==='localLinks')return {links:states.filter(s=>s.heads.length===1&&(s.heads[0].value as {bookId:string}).bookId).map(s=>({localMd5:s.entity.slice(12),bookId:(s.heads[0].value as {bookId:string}).bookId}))};
      if(request.action==='autoLinkLocalBook'){
        if(!this.weReadSettings.enabled||!this.getWeReadApiKey())throw Error('请先连接微信读书。');
        const bookId=request.bookId!;
        if(snapshot||states.some(state=>state.heads.some(head=>(head.value as {bookId?:string})?.bookId===bookId)))return {linked:false};
        library.coverUrl(bookId);
        await this.weReadLinkStore.save({
          entity:'weread-link:'+request.localMd5,
          expectedHeads:[],
          value:{bookId},
        });
        return {linked:true};
      }
      if(request.action==='linkLocalBook'){
        if(request.bookId)library.coverUrl(request.bookId);
        await this.weReadLinkStore.save({entity:'weread-link:'+request.localMd5,expectedHeads:snapshot?.heads.map(h=>h.revision)||[],value:{bookId:request.bookId!}});return {linked:!!request.bookId};
      }
      if(!this.weReadSettings.enabled||!this.getWeReadApiKey())throw Error('请先连接微信读书。');
      const bookId=(snapshot?.heads[0]?.value as {bookId:string}|undefined)?.bookId;if(!bookId)throw Error('这本书尚未关联微信读书。');
      if(!library.snapshot().books.some(b=>b.bookId===bookId))await library.notebooks();
      const preview=await library.previewNotes(bookId);return {bookId,items:preview.items};
    }
    if(request.action==='settings'){this.openAiReaderSettings('weread');return {message:'请在插件设置中启用微信读书并关联官方 API 密钥。'};}
    if(request.action==='disconnect'){await this.disconnectWeRead();return status();}
    if(request.action==='openShelf')return this.openWeReadPage('https://weread.qq.com/web/shelf');
    if(!this.weReadSettings.enabled||!this.getWeReadApiKey())throw Error('请先在连接设置中启用微信读书，并关联官方 API Key。');
    if(request.action==='syncShelf'){await library.syncShelf();return status();}
    if(request.action==='notebooks')return library.notebooks();
    if(request.action==='cover')return this.getWeReadCover(request.bookId!);
    if(request.action==='progress')return {progress:await library.progress(request.bookId!)};
    if(request.action==='previewNotes')return library.previewNotes(request.bookId!);
    if(request.action==='importNotes')return library.importNotes(request.previewId!);
    if(request.action==='openBook'||request.action==='openBookBrowser'){const link=library.link(request.bookId!);if(!link)throw Error('官方接口没有提供可用的阅读或详情链接，请在官方书架中查找此书。');return this.openWeReadPage(link.href,request.action==='openBookBrowser');}
    throw Error('暂不支持此微信读书操作。');
  }

  getWeReadApiKey(): string | null {
    return this.weReadCredentials?.getApiKey() ?? null;
  }

  setWeReadApiKey(value: string): void {
    if (!this.weReadCredentials) {
      throw new Error("微信读书密钥库尚未就绪");
    }
    this.weReadCredentials.setApiKey(value);
  }

  isWeReadEnabled(): boolean {
    return this.weReadSettings.enabled;
  }

  async setWeReadEnabled(enabled: boolean): Promise<void> {
    this.weReadSettings = { ...this.weReadSettings, enabled };
    this.pluginData = { ...this.pluginData, weRead: this.weReadSettings };
    await this.saveData(this.pluginData);
  }

  async testWeReadConnection(): Promise<WeReadShelfSummary> {
    if (!this.weReadClient) {
      throw new Error("微信读书客户端尚未就绪");
    }
    const shelf = await this.weReadClient.getShelf();
    return summarizeWeReadShelf(shelf);
  }

  async openWeReadNativePrototype():Promise<void>{
    if(!this.weReadPocSettings.experimentalWebViewer||detectWebViewerStatus(this.app)!=='enabled')throw Error('请先启用官方 Web Viewer，并允许 Reader OS 实验适配。');
    const workspace=this.app.workspace;
    const existing=workspace.getLeavesOfType(WEREAD_NATIVE_VIEW_TYPE)[0];
    if(existing){this.weReadReadingFocus.restore();await workspace.revealLeaf(existing);return;}
    const original=workspace.getLeavesOfType('webviewer')[0];
    const url=trustedWeReadLink(original?.getViewState().state?.url)||'https://weread.qq.com/web/shelf';
    const anchor=workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)[0];
    const leaf=workspace.getLeaf('tab');
    try{await leaf.setViewState({type:WEREAD_NATIVE_VIEW_TYPE,active:true,state:{url}});await workspace.revealLeaf(leaf);
      this.weReadReadingLeaf=leaf;
      const pane=leaf.view.containerEl.closest<HTMLElement>('.workspace-tabs');
      const anchorPane=anchor?.view.containerEl.closest<HTMLElement>('.workspace-tabs')??pane;
      if(pane&&anchorPane)this.weReadReadingFocus.enter(anchorPane,pane,()=>{void this.openWeReadWorkspace();},()=>this.syncReaderActivity());
    }catch(error){leaf.detach();throw error;}
  }

  async openWeReadWorkspace():Promise<void>{
    await this.activateReaderCenter();
    const leaf=this.app.workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)[0];
    if(!(leaf?.view instanceof ReaderCenterView))throw Error('Reader OS 视图尚未就绪。');
    leaf.view.openWeReadWorkspace();
  }

  private queueWindowFocusCheck(): void {
    if (this.windowFocusTimer !== null) {
      window.clearTimeout(this.windowFocusTimer);
    }
    this.windowFocusTimer = window.setTimeout(() => {
      this.windowFocusTimer = null;
      this.syncReaderActivity();
    }, 0);
  }

  private syncReaderActivity(): void {
    const activeLeaf = this.app.workspace.activeLeaf;
    const isObsidianFocused = document.hasFocus();
    for (const leaf of this.app.workspace.getLeavesOfType(
      READER_CENTER_VIEW_TYPE,
    )) {
      if (leaf.view instanceof ReaderCenterView) {
        leaf.view.setActive(
          isReaderActivelyUsed(leaf === activeLeaf, isObsidianFocused, leaf.view.containerEl.isShown()),
        );
      }
    }
    this.playbackBar?.refresh();
  }

  private async activateReaderCenter(): Promise<void> {
    let leaf: WorkspaceLeaf | null =
      this.app.workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)[0] ?? null;

    if (!leaf) {
      leaf = this.app.workspace.getLeaf("tab");
      await leaf.setViewState({
        type: READER_CENTER_VIEW_TYPE,
        active: true,
      });
    }

    await this.app.workspace.revealLeaf(leaf);
  }

  private async importVaultBooks(): Promise<void> {
    await this.activateReaderCenter();
    const leaf = this.app.workspace.getLeavesOfType(
      READER_CENTER_VIEW_TYPE,
    )[0];
    if (!(leaf?.view instanceof ReaderCenterView)) {
      throw new Error("Reader Center view is unavailable");
    }
    await leaf.view.syncVaultBooks(true);
  }

  private refreshReadersForPath(path: string): void {
    if(path!==readerDataPaths(this.dataFolder).state && !path.startsWith(`${readerDataPaths(this.dataFolder).state}/`) && !isVaultBooksPath(path,this.dataFolder) && path!==readerDataPaths(this.dataFolder).metadata && !path.startsWith(`${readerDataPaths(this.dataFolder).metadata}/`)) return;
    for(const leaf of this.app.workspace.getLeavesOfType(READER_CENTER_VIEW_TYPE)) {
      if(leaf.view instanceof ReaderCenterView) leaf.view.queueVaultSync();
    }
  }

  private syncOpenReaderBook(file: TFile): void {
    if (!isBookInBooksFolder(file.path,this.dataFolder)) return;
    for (const leaf of this.app.workspace.getLeavesOfType(
      READER_CENTER_VIEW_TYPE,
    )) {
      if (leaf.view instanceof ReaderCenterView) {
        void leaf.view.importVaultBook(file).catch((error) => {
          console.error("Reader Center could not import a vault book", error);
        });
      }
    }
  }

  private async openAnnotation(
    bookKey: string,
    annotationId: string,
  ): Promise<void> {
    await this.activateReaderCenter();
    const leaf = this.app.workspace.getLeavesOfType(
      READER_CENTER_VIEW_TYPE,
    )[0];
    if (!(leaf?.view instanceof ReaderCenterView)) {
      throw new Error("Reader Center view is unavailable");
    }
    leaf.view.openAnnotation(bookKey, annotationId);
  }
}
