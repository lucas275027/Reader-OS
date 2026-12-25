import {
  App,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  SecretComponent,
} from "obsidian";
import type { WeReadShelfSummary } from "../weread/WeReadOfficialClient";
import type { WeReadPocSettings } from '../weread/WeReadPocSettings';
import type { DoubaoTtsSettings } from "../tts/DoubaoTtsSettings";
import { playTtsPreview } from "../tts/TtsPreviewPlayer";
import type { AiTagSettings } from "../ai/AiTagSettings";
import type { AiReaderSettings } from "../ai/AiReaderSettings";

export interface ReaderCenterSettingsHost extends Plugin {
  getReaderDataFolder(): string;
  moveReaderDataFolder(path:string): Promise<void>;
  readerPreferences(patch?:Record<string,string>):Promise<Record<string,string>>;
  getWeReadPocSettings(): WeReadPocSettings;
  updateWeReadPocSettings(patch: Partial<WeReadPocSettings>): Promise<void>;
  openWeReadPoc(): Promise<void>;
  openWeReadNativePrototype():Promise<void>;
  getWeReadApiKey(): string | null;
  getWeReadSecretId(): string;
  setWeReadSecretId(id:string): Promise<void>;
  disconnectWeRead(): Promise<void>;
  setWeReadApiKey(value: string): void;
  isWeReadEnabled(): boolean;
  setWeReadEnabled(enabled: boolean): Promise<void>;
  testWeReadConnection(): Promise<WeReadShelfSummary>;
  openWeReadWorkspace(): Promise<void>;
  getDoubaoTtsApiKey(): string | null;
  setDoubaoTtsApiKey(value: string): void;
  getDoubaoTtsSettings(): DoubaoTtsSettings;
  updateDoubaoTtsSettings(patch: Partial<DoubaoTtsSettings>): Promise<void>;
  testDoubaoTtsConnection(): Promise<ArrayBuffer>;
  clearDoubaoTtsCache(): Promise<void>;
  getAiTagApiKey(): string | null;
  setAiTagApiKey(value: string): void;
  getAiTagSettings(): AiTagSettings;
  updateAiTagSettings(patch: Partial<AiTagSettings>): Promise<void>;
  getAiTagRegistryStats(): { active: number; candidate: number };
  getAiReaderApiKey(): string | null;
  setAiReaderApiKey(value: string): void;
  getAiReaderSettings(): AiReaderSettings;
  updateAiReaderSettings(patch: Partial<AiReaderSettings>): Promise<void>;
  testAiReaderConnection(): Promise<string>;
}

function connectionSummary(summary: WeReadShelfSummary): string {
  const parts = [`${summary.books} 本电子书`];
  if (summary.albums > 0) parts.push(`${summary.albums} 个有声书`);
  if (summary.articles > 0) parts.push("1 个文章收藏");
  return `微信读书连接成功：共 ${summary.total} 个书架条目（${parts.join("、")}）`;
}

export class ReaderCenterSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly host: ReaderCenterSettingsHost,
  ) {
    super(app, host);
  }

  private activeSection: "weread" | "ai" | "speech" | "advanced" | "general" | "library" = "general";

  selectSection(section: "weread" | "ai" | "speech" | "advanced" | "general" | "library"): void {
    this.activeSection = section;
    if (this.containerEl.isConnected) this.display();
  }

  private disclosure(parent: HTMLElement, label: string): HTMLElement {
    const details = parent.createEl("details", { cls: "reader-os-settings-disclosure" });
    details.createEl("summary", { text: label });
    return details.createDiv();
  }

  display(): void {
    const { containerEl } = this;
    this.preferenceRender++;
    containerEl.empty();
    containerEl.addClass("reader-os-settings");
    containerEl.createEl("h2", { text: "Reader OS 设置" });
    containerEl.createEl("p", {
      text: "管理启动偏好、书库与服务。字体、排版和阅读操作可在阅读器内调整。",
      cls: "reader-os-settings-intro",
    });
    const sections = [
      { id: "general", label: "通用" },
      { id: "library", label: "书库" },
      { id: "weread", label: "微信读书" },
      { id: "ai", label: "AI 服务" },
      { id: "speech", label: "朗读" },
      { id: "advanced", label: "高级" },
    ] as const;
    const navigation = containerEl.createEl("nav", { cls: "reader-os-settings-nav" });
    navigation.setAttribute("aria-label", "设置分类");
    const content = containerEl.createDiv({ cls: "reader-os-settings-content" });
    const buttons: HTMLButtonElement[] = [];
    const panels: HTMLElement[] = [];
    const select = (index: number) => {
      this.activeSection = sections[index].id;
      buttons.forEach((button, i) => button.setAttribute("aria-current", i === index ? "page" : "false"));
      panels.forEach((panel, i) => { panel.hidden = i !== index; });
    };
    sections.forEach((section, index) => {
      const button = navigation.createEl("button", { text: section.label, attr: { type: "button" } });
      button.addEventListener("click", () => select(index));
      const panel = content.createEl("section");
      panel.setAttribute("aria-label", section.label);
      buttons.push(button);
      panels.push(panel);
      if (section.id === "weread") this.renderWeRead(panel);
      if (section.id === "ai") this.renderAi(panel);
      if (section.id === "general" || section.id === "library") void this.renderPreferences(panel,section.id);
      if (section.id === "library") this.renderDataFolder(panel);
      if (section.id === "speech") this.renderSpeech(panel);
      if (section.id === "advanced") this.renderAdvanced(panel);
    });
    select(sections.findIndex(section => section.id === this.activeSection));
  }

  private renderDataFolder(container: HTMLElement): void {
    let value = this.host.getReaderDataFolder();
    new Setting(container).setName('阅读数据文件夹')
      .setDesc('相对于当前笔记库。图书、摘录、知识卡和同步数据统一保存在这里。移动时会暂时关闭并重新打开阅读器。')
      .addText(text => text.setPlaceholder('30 Resources/Reader Center').setValue(value).onChange(next => { value = next; }))
      .addButton(button => button.setButtonText('移动文件夹').onClick(async () => {
        button.setDisabled(true).setButtonText('正在移动…');
        try { await this.host.moveReaderDataFolder(value); new Notice('阅读数据文件夹已更新'); }
        catch (error) { new Notice(error instanceof Error ? error.message : '移动失败'); }
        finally { button.setDisabled(false).setButtonText('移动文件夹'); }
      }));
  }

  private preferenceRender=0;
  private async renderPreferences(container:HTMLElement,section:'general'|'library'):Promise<void> {
    const generation=this.preferenceRender;
    const status=container.createEl('p',{text:'正在读取已有配置…',cls:'setting-item-description'});
    try {
      const values=await this.host.readerPreferences();
      if(generation!==this.preferenceRender||!container.isConnected)return;
      status.remove();
      const save=async(key:string,value:string)=>{try{Object.assign(values,await this.host.readerPreferences({[key]:value}));}catch(error){new Notice(error instanceof Error?error.message:'保存失败');this.display();}};
      const toggle=(key:string,name:string,desc='',inverse=false)=>new Setting(container).setName(name).setDesc(desc).addToggle(t=>t.setValue((values[key]==='yes')!==inverse).onChange(value=>save(key,(value!==inverse)?'yes':'no')));
      const choice=(key:string,name:string,options:Record<string,string>,fallback:string)=>new Setting(container).setName(name).addDropdown(d=>d.addOptions({...options,...(values[key]&&!options[values[key]]?{[values[key]]:values[key]}:{})}).setValue(values[key]||fallback).onChange(value=>save(key,value)));
      if(section==='general') {
        new Setting(container).setName('启动与界面').setHeading();
        toggle('isOpenBook','启动时继续阅读','打开上次阅读的图书。');
        choice('appearance','Reader OS 界面主题',{light:'浅色',dark:'深色'},'light');
        choice('coverMotion','书籍动态效果',{system:'跟随系统',on:'始终开启',off:'关闭'},'system');
        choice('lang','界面语言',{zhCN:'简体中文',zhTW:'繁體中文',en:'English'},'zhCN');
        new Setting(container).setName('阅读辅助').setHeading();
        toggle('isDisableAI','启用 AI 功能','服务地址与模型在「AI 服务」中配置。',true);
        toggle('isManualScroll','AI 回答自动跟随','关闭后保留手动滚动的位置。',true);
        choice('searchEngine','默认网页搜索',{google:'Google',baidu:'百度',bing:'Bing',duckduckgo:'DuckDuckGo'},'google');
        new Setting(container).setName('快捷键').setDesc('使用 Obsidian 的快捷键页面配置 Reader OS 命令。').addButton(b=>b.setButtonText('打开快捷键').onClick(()=>{(this.app as any).setting.openTabById('hotkeys');}));
      } else {
        new Setting(container).setName('导入与显示').setHeading();
        toggle('isPrecacheBook','导入后预缓存','提前生成缓存，缩短首次打开等待。');
        toggle('isUseOriginalName','使用文件名作为书名');
        toggle('isExportOriginalName','导出时保留原文件名');
        toggle('isDisablePDFCover','使用 PDF 首页作为封面','',true);
        toggle('isDisableCrop','裁剪书籍封面','',true);
        toggle('isShowShelfBookCount','显示分类中的图书数量');
        toggle('isHideShelfBook','隐藏已加入分类的图书');
        new Setting(container).setName('启动时打开书架').setDesc('留空时打开默认书架。保留原有书架名称。').addText(t=>t.setValue(values.startupShelf||'').onChange(value=>save('startupShelf',value)));
        const advanced=this.disclosure(container,'删除行为');
        new Setting(advanced).setName('跳过回收站').setDesc('开启后删除图书将无法从回收站恢复。').addToggle(t=>t.setValue(values.isDisableTrashBin==='yes').onChange(value=>save('isDisableTrashBin',value?'yes':'no')));
        new Setting(advanced).setName('移出分类时同时删除图书').addToggle(t=>t.setValue(values.isDeleteShelfBook==='yes').onChange(value=>save('isDeleteShelfBook',value?'yes':'no')));
      }
    }catch(error){if(generation===this.preferenceRender&&container.isConnected){status.textContent=error instanceof Error?error.message:'读取失败';new Setting(container).addButton(b=>b.setButtonText('重试').onClick(()=>this.display()));}}
  }

  private renderWeRead(containerEl: HTMLElement): void {
    new Setting(containerEl).setName("微信读书同步").setHeading();
    containerEl.createEl("p", {
      text: "连接官方 API 后，可以同步书架、划线与想法。API 密钥保存在 Obsidian 密钥库。",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("启用微信读书同步")
      .setDesc("关闭时不会主动连接微信读书。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.host.isWeReadEnabled())
          .onChange(async (value) => this.host.setWeReadEnabled(value)),
      );

    const keySetting=new Setting(containerEl).setName('微信读书 API 密钥').setDesc('选择或新建官方 API Key 引用；密钥留在 Obsidian 密钥库，不发送给阅读器前端。网页登录不会自动连接 API。');
    if(typeof SecretComponent==='function' && this.app.secretStorage) {
      keySetting.addComponent(el=>new SecretComponent(this.app,el).setValue(this.host.getWeReadSecretId()).onChange(id=>this.host.setWeReadSecretId(id)));
    } else {
      keySetting.setDesc('当前宿主不支持密钥选择，仅在本次会话使用，关闭后需重新输入。').addText(text=>{text.inputEl.type='password';text.setPlaceholder('wrk-…').onChange(value=>this.host.setWeReadApiKey(value));});
    }
    new Setting(containerEl).setName('获取官方 API Key').setDesc('在微信读书官方页面自行获取，然后在上方关联。').addButton(button=>button.setButtonText('打开官方获取页面').onClick(()=>window.open('https://weread.qq.com/r/weread-skills')));
    new Setting(containerEl).setName('断开微信读书连接').setDesc('停止 API 访问并清空来源缓存；保留已导入的笔记和密钥库中的密钥。').addButton(button=>button.setButtonText('断开连接').onClick(async()=>{await this.host.disconnectWeRead();this.display();}));

    new Setting(containerEl)
      .setName("测试连接")
      .setDesc("读取书架概览，不会修改微信读书或本地数据。")
      .addButton((button) =>
        button.setButtonText("测试").onClick(async () => {
          button.setDisabled(true);
          try {
            const summary = await this.host.testWeReadConnection();
            new Notice(connectionSummary(summary), 8_000);
          } catch (error) {
            new Notice(
              error instanceof Error ? error.message : "微信读书连接失败",
              8_000,
            );
          } finally {
            button.setDisabled(false);
          }
        }),
      );

    new Setting(containerEl).setName('微信读书书架与个人笔记').setDesc('在 Reader OS 中同步书架、预览划线与想法；确认后再导入 Obsidian。').addButton(button=>button.setButtonText('打开微信读书').setCta().onClick(async()=>{try{await this.host.openWeReadWorkspace();}catch{new Notice('无法打开微信读书页面，请重试。');}}));
  }

  private renderAi(containerEl: HTMLElement): void {
    new Setting(containerEl).setName("AI问书 · 阅读助手").setHeading();
    containerEl.createEl("p", {
      text: "用于阅读页右侧 AI 与划词后的“AI问书”。会结合当前书名、章节、阅读上下文和选中文字回答；API Key 仅保存在 Obsidian 密钥库。",
      cls: "setting-item-description",
    });
    const aiReader = this.host.getAiReaderSettings();
    new Setting(containerEl)
      .setName("接口地址")
      .setDesc("填写 OpenAI 兼容服务的 API 根地址，例如 https://api.openai.com/v1。")
      .addText((text) =>
        text
          .setPlaceholder("https://api.openai.com/v1")
          .setValue(aiReader.endpoint)
          .onChange((value) =>
            this.host.updateAiReaderSettings({ endpoint: value.trim() }),
          ),
      );
    new Setting(containerEl)
      .setName("模型")
      .setDesc("用于 AI 问书、阅读计划和图书分类。填写服务商提供的模型 ID。")
      .addText((text) =>
        text
          .setPlaceholder("gpt-4.1-mini")
          .setValue(aiReader.model)
          .onChange((value) =>
            this.host.updateAiReaderSettings({ model: value.trim() }),
          ),
      );
    new Setting(containerEl)
      .setName("API Key")
      .setDesc("本地无鉴权服务可以留空；密钥不会发送到阅读器 iframe。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("API Key")
          .setValue(this.host.getAiReaderApiKey() ?? "")
          .onChange((value) => this.host.setAiReaderApiKey(value));
      });
    new Setting(containerEl)
      .setName("测试连接")
      .setDesc("用当前配置发送一条极短的测试请求。")
      .addButton((button) =>
        button.setButtonText("测试").onClick(async () => {
          button.setDisabled(true);
          try {
            await this.host.testAiReaderConnection();
            new Notice("AI问书连接成功");
          } catch (error) {
            new Notice(
              error instanceof Error ? error.message : "AI问书连接失败",
              8_000,
            );
          } finally {
            button.setDisabled(false);
          }
        }),
      );

    const tagSettings = this.disclosure(containerEl, "标签推荐服务");
    this.renderTags(tagSettings);
  }

  private renderTags(containerEl: HTMLElement): void {
    new Setting(containerEl).setName("标签推荐").setHeading();
    containerEl.createEl("p", {
      text: "用于摘录弹窗中的 AI 推荐标签。支持 OpenAI 兼容接口；API Key 仅保存在 Obsidian 密钥库。",
      cls: "setting-item-description",
    });
    const aiTags = this.host.getAiTagSettings();
    new Setting(containerEl)
      .setName("接口地址")
      .setDesc("填写服务的 API 根地址，例如 https://api.openai.com/v1。")
      .addText((text) =>
        text
          .setPlaceholder("https://api.openai.com/v1")
          .setValue(aiTags.endpoint)
          .onChange((value) =>
            this.host.updateAiTagSettings({ endpoint: value.trim() }),
          ),
      );
    new Setting(containerEl)
      .setName("模型")
      .setDesc("填写服务商提供的模型 ID。")
      .addText((text) =>
        text
          .setPlaceholder("gpt-4.1-mini")
          .setValue(aiTags.model)
          .onChange((value) =>
            this.host.updateAiTagSettings({ model: value.trim() }),
          ),
      );
    new Setting(containerEl)
      .setName("API Key")
      .setDesc("本地无鉴权服务可以留空。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("API Key")
          .setValue(this.host.getAiTagApiKey() ?? "")
          .onChange((value) => this.host.setAiTagApiKey(value));
      });
    const policy = this.disclosure(containerEl, "标准标签与推荐规则");
    const registry = this.host.getAiTagRegistryStats();
    new Setting(policy)
      .setName("严格标准标签模式")
      .setDesc("开启。禁止 AI 自动创建标签，正常推荐只能使用 ACTIVE Knowledge Tags。");
    new Setting(policy)
      .setName("单条摘录最多推荐")
      .setDesc("3 个（固定治理规则）");
    new Setting(policy)
      .setName("最低置信度")
      .setDesc("0.70（低于阈值的结果会被本地校验器删除）");
    new Setting(policy)
      .setName("允许空结果")
      .setDesc("开启。没有准确标签时不会为了凑数量生成标签。");
    new Setting(policy)
      .setName("标准知识标签")
      .setDesc(`${registry.active} 个 ACTIVE · ${registry.candidate} 个 CANDIDATE`);
    new Setting(policy)
      .setName("兼容模式（非标准标签库）")
      .setDesc("仅当标准 Registry 没有 ACTIVE 标签时，允许从 Vault 已有标签中召回；不会创造新标签。")
      .addToggle((toggle) =>
        toggle.setValue(aiTags.compatibilityMode).onChange((value) =>
          this.host.updateAiTagSettings({ compatibilityMode: value }),
        ),
      );
    const rules = policy.createEl("details");
    rules.createEl("summary", { text: "查看 AI 推荐规则" });
    rules.createEl("p", {
      text: "推荐流程：Policy → Registry → Candidate Retrieval → AI Classification → Local Validation。只能使用 ACTIVE Knowledge Tags，最多 3 个，允许返回 0 个；Operational、Property、Entity、Blocked、Deprecated、Candidate 均会被过滤。",
      cls: "setting-item-description",
    });

  }

  private renderSpeech(containerEl: HTMLElement): void {
    new Setting(containerEl).setName("朗读 · 豆包语音").setHeading();
    containerEl.createEl("p", {
      text: "高品质朗读通过火山引擎豆包语音合成模型 2.0 生成。API Key 仅保存在 Obsidian 密钥库，阅读正文会按朗读分块发送到豆包语音服务。",
      cls: "setting-item-description",
    });

    const doubao = this.host.getDoubaoTtsSettings();
    new Setting(containerEl)
      .setName("启用高品质朗读")
      .setDesc("关闭后仍可使用系统语音，不会连接豆包语音。")
      .addToggle((toggle) =>
        toggle.setValue(doubao.enabled).onChange((value) =>
          this.host.updateDoubaoTtsSettings({ enabled: value }),
        ),
      );

    new Setting(containerEl)
      .setName("豆包语音 API Key")
      .setDesc("来自火山引擎豆包语音新版控制台 API Key 管理。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("API Key")
          .setValue(this.host.getDoubaoTtsApiKey() ?? "")
          .onChange((value) => this.host.setDoubaoTtsApiKey(value));
      });

    new Setting(containerEl)
      .setName("当前音色")
      .setDesc("这里的名称会同步显示在阅读器的“声音”菜单中。")
      .addDropdown((dropdown) => {
        for (const voice of doubao.voices) {
          dropdown.addOption(voice.speaker, voice.label);
        }
        dropdown.setValue(doubao.speaker).onChange((speaker) =>
          this.host.updateDoubaoTtsSettings({ speaker }),
        );
      });

    const voices = this.disclosure(containerEl, "管理音色");
    new Setting(voices)
      .setName("音色列表")
      .setDesc("名称用于阅读器显示，音色 ID 对应火山引擎控制台中的 speaker ID。")
      .setHeading();

    for (const voice of doubao.voices) {
      new Setting(voices)
        .setName(voice.label)
        .setDesc("音色名称与音色 ID")
        .addText((text) =>
          text
            .setPlaceholder("音色名称")
            .setValue(voice.label)
            .onChange(async (label) => {
              const nextLabel = label.trim();
              if (!nextLabel) return;
              const current = this.host.getDoubaoTtsSettings();
              await this.host.updateDoubaoTtsSettings({
                voices: current.voices.map((item) =>
                  item.id === voice.id ? { ...item, label: nextLabel } : item,
                ),
              });
            }),
        )
        .addText((text) =>
          text
            .setPlaceholder("speaker ID")
            .setValue(voice.speaker)
            .onChange(async (speaker) => {
              const nextSpeaker = speaker.trim();
              if (!nextSpeaker) return;
              const current = this.host.getDoubaoTtsSettings();
              await this.host.updateDoubaoTtsSettings({
                speaker:
                  current.speaker === voice.speaker
                    ? nextSpeaker
                    : current.speaker,
                voices: current.voices.map((item) =>
                  item.id === voice.id
                    ? { ...item, speaker: nextSpeaker }
                    : item,
                ),
              });
            }),
        )
        .addExtraButton((button) =>
          button
            .setIcon("trash-2")
            .setTooltip("删除音色")
            .setDisabled(doubao.voices.length <= 1)
            .onClick(async () => {
              const current = this.host.getDoubaoTtsSettings();
              const voices = current.voices.filter((item) => item.id !== voice.id);
              if (!voices.length) return;
              await this.host.updateDoubaoTtsSettings({
                voices,
                speaker:
                  current.speaker === voice.speaker
                    ? voices[0].speaker
                    : current.speaker,
              });
              this.display();
            }),
        );
    }

    new Setting(voices).addButton((button) =>
      button
        .setButtonText("新增音色")
        .setIcon("plus")
        .onClick(async () => {
          const current = this.host.getDoubaoTtsSettings();
          await this.host.updateDoubaoTtsSettings({
            voices: [
              ...current.voices,
              {
                id: `custom-${Date.now().toString(36)}`,
                label: "新音色",
                locale: "zh-CN",
                speaker: `speaker-${Date.now().toString(36)}`,
              },
            ],
          });
          this.display();
        }),
    );

    const advanced = this.disclosure(containerEl, "服务参数与缓存");
    new Setting(advanced)
      .setName("Resource ID")
      .setDesc("豆包语音合成模型 2.0 默认使用 seed-tts-2.0；需与音色所属模型匹配。")
      .addText((text) =>
        text
          .setPlaceholder("seed-tts-2.0")
          .setValue(doubao.resourceId)
          .onChange((value) =>
            this.host.updateDoubaoTtsSettings({ resourceId: value.trim() }),
          ),
      );

    new Setting(advanced)
      .setName("本地朗读缓存")
      .setDesc("同一文本、音色和语速再次播放时优先使用本地缓存，减少等待和重复计费。")
      .addToggle((toggle) =>
        toggle.setValue(doubao.cacheEnabled).onChange((value) =>
          this.host.updateDoubaoTtsSettings({ cacheEnabled: value }),
        ),
      );

    new Setting(advanced)
      .setName("试听豆包语音")
      .setDesc("强制直连豆包合成一小段语音，不读取本地缓存，可同时检查 API Key、音色与 Resource ID。")
      .addButton((button) =>
        button.setButtonText("试听").onClick(async () => {
          button.setDisabled(true);
          try {
            const audio = await this.host.testDoubaoTtsConnection();
            await playTtsPreview(audio);
            new Notice("豆包语音试听完成");
          } catch (error) {
            new Notice(
              error instanceof Error ? error.message : "豆包语音连接失败",
              8_000,
            );
          } finally {
            button.setDisabled(false);
          }
        }),
      );

    new Setting(advanced)
      .setName("清除朗读缓存")
      .setDesc("删除已经生成的本地 MP3；下次朗读会重新请求豆包语音。")
      .addButton((button) =>
        button.setButtonText("清除").onClick(async () => {
          button.setDisabled(true);
          try {
            await this.host.clearDoubaoTtsCache();
            new Notice("朗读缓存已清除");
          } finally {
            button.setDisabled(false);
          }
        }),
      );

  }

  private renderAdvanced(containerEl: HTMLElement): void {
    new Setting(containerEl).setName("实验功能").setHeading();
    containerEl.createEl("p", {
      text: "用于测试微信读书的网页阅读与宿主适配。日常同步请使用「微信读书」分类。",
      cls: "setting-item-description",
    });
    const tools = this.disclosure(containerEl, "网页阅读实验");
    this.renderExperiments(tools);
  }

  private renderExperiments(containerEl: HTMLElement): void {
    new Setting(containerEl).setName('微信读书 PoC · 网页阅读验证').setHeading();
    const poc = this.host.getWeReadPocSettings();
    new Setting(containerEl)
      .setName('开启微信读书 PoC')
      .setDesc('默认关闭。开启后提供独立验证页面；只有点击阅读操作才连接官方网页，不需要 API Key，不改动本地图书。')
      .addToggle(toggle => toggle.setValue(poc.enabled).onChange(async enabled => {
        await this.host.updateWeReadPocSettings({ enabled });
        this.display();
      }));
    if (poc.enabled) {
      new Setting(containerEl)
        .setName('允许实验性 Web Viewer 适配')
        .setDesc('使用可选私有适配尝试打开独立网页标签页，宿主升级可能失效。需先启用 Obsidian 核心插件 Web Viewer；失败则使用浏览器。')
        .addToggle(toggle => toggle.setValue(poc.experimentalWebViewer).onChange(async experimentalWebViewer => {
          await this.host.updateWeReadPocSettings({ experimentalWebViewer });
        }));
      new Setting(containerEl)
        .setName('验证网页阅读')
        .setDesc('尝试 Web Viewer、iframe 或外部浏览器；扫码、翻页与重启恢复由你确认。')
        .addButton(button => button.setButtonText('打开验证页面').onClick(async () => {
          try { await this.host.openWeReadPoc(); }
          catch { new Notice('无法打开微信读书验证页面，请重试。'); }
        }));
    }
    new Setting(containerEl).setName('Reader OS 原生容器原型').setDesc('独立实验入口：由官方 Web Viewer 承担阅读，切换书架和笔记时保留网页实例；依赖当前宿主私有接口。').addButton(button=>button.setButtonText('打开原生容器原型').onClick(()=>{void this.host.openWeReadNativePrototype().catch(error=>new Notice(error instanceof Error?error.message:'无法打开原型。'));}));
  }
}
