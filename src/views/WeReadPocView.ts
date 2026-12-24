import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { WEREAD_SHELF_URL, type WebViewerStatus, type WeReadPocLaunchResult } from '../weread/WeReadPocLauncher';

export const WEREAD_POC_VIEW_TYPE = 'reader-os-weread-poc';
export interface WeReadPocViewOptions {
  isEnabled: () => boolean;
  isExperimentalWebViewerEnabled: () => boolean;
  getWebViewerStatus: () => WebViewerStatus;
  environment: string;
  openShelf: () => Promise<WeReadPocLaunchResult>;
  openBrowser: () => Promise<WeReadPocLaunchResult>;
}

/** Deliberately separate from the EPUB/PDF engine and its message/data bridges. */
export class WeReadPocView extends ItemView {
  private frame: HTMLIFrameElement | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private statusEl: HTMLElement | null = null;
  private frameSlot: HTMLElement | null = null;
  private logEl: HTMLTextAreaElement | null = null;
  private events: string[] = [];
  private closed = false;
  private launchButtons: HTMLButtonElement[] = [];

  constructor(leaf: WorkspaceLeaf, private readonly options: WeReadPocViewOptions) { super(leaf); }
  getViewType(): string { return WEREAD_POC_VIEW_TYPE; }
  getDisplayText(): string { return '微信读书 PoC'; }
  getIcon(): string { return 'globe'; }

  async onOpen(): Promise<void> {
    this.closed = false;
    this.contentEl.empty();
    this.contentEl.addClass('reader-os-weread-poc');
    if (!this.options.isEnabled()) {
      this.contentEl.createEl('p', { text: '微信读书 PoC 未开启。请先在 Reader OS 插件设置中开启验证入口。' });
      return;
    }
    const body = this.contentEl.createDiv({ cls: 'reader-os-weread-body' });
    body.createEl('p', { text: '实验性功能 · P0', cls: 'reader-os-weread-eyebrow' });
    body.createEl('h1', { text: '微信读书，先验证阅读体验' });
    body.createEl('p', { text: '使用微信读书官方网页。此页面不读取 Cookie、API Key、书架或图书正文。' });
    body.createEl('p', { text: '建议优先使用外部浏览器。若官方页面提示不支持第三方工具，请停止内嵌；本探针不会移除或绕过提示。' });
    const capabilities = body.createDiv({ cls: 'reader-os-weread-capabilities' });
    const viewerStatus = { enabled: '已启用（实验检测）', disabled: '未启用（实验检测）', unknown: '无法检测，请在核心插件设置中确认' }[this.options.getWebViewerStatus()];
    capabilities.createEl('p', { text: `Web Viewer：${viewerStatus}` });
    capabilities.createEl('p', { text: `实验适配：${this.options.isExperimentalWebViewerEnabled() ? '已允许' : '关闭，默认使用浏览器兜底'}` });
    capabilities.createEl('p', { text: `${this.options.environment} · API 连接与网页登录相互独立` });
    const actions = body.createDiv({ cls: 'reader-os-weread-actions' });
    this.launchButtons = [
      this.button(actions, '打开微信读书书架', () => void this.launch(this.options.openShelf, 0), true),
      this.button(actions, '外部浏览器打开', () => void this.launch(this.options.openBrowser, 1)),
    ];
    this.button(actions, '尝试内嵌', () => this.startFrame());
    this.button(actions, '停止内嵌', () => { this.stopFrame(); this.status('已停止内嵌页面。'); });
    this.statusEl = body.createEl('p', { text: '尚未测试。点击操作开始；成功打开标签页不代表已登录或能阅读。', attr: { role: 'status', 'aria-live': 'polite' } });
    this.frameSlot = body.createDiv({ cls: 'reader-os-weread-frame-slot' });
    const detail = body.createEl('details');
    detail.createEl('summary', { text: '使用前须知' });
    detail.createEl('p', { text: 'Web Viewer 为独立标签页，不是 Reader OS 同区域内嵌。其打开接口与启用检测属于可选私有适配，宿主升级可能失效；失败时会尝试浏览器。' });
    detail.createEl('p', { text: 'Obsidian 第三方插件可能访问 Web Viewer 的 Cookie。登录涉及敏感信息时，可选择外部浏览器。网页登录与阅读进度由微信读书管理。' });
    detail.createEl('p', { text: 'iframe 若空白、拒绝连接或无法登录，请停止内嵌，改用 Web Viewer 或浏览器。不会绕过网页安全策略。' });
    const checks = body.createDiv({ cls: 'reader-os-weread-checks' });
    checks.createEl('h2', { text: '人工验证记录' });
    checks.createEl('p', { text: '仅记录本次会话；这里的“通过”是人工确认，不是自动检测结论。记录不含账号、页面地址或登录信息。' });
    for (const route of ['Web Viewer', 'iframe', '外部浏览器']) {
      const group = checks.createEl('fieldset');
      group.createEl('legend', { text: route });
      for (const check of ['二维码可见', '扫码登录', '打开图书与翻页', '关闭重开恢复', '重启 Obsidian 后恢复']) {
        const label = group.createEl('label', { cls: 'reader-os-weread-check' });
        label.createEl('span', { text: check });
        const select = label.createEl('select', { attr: { 'aria-label': `${route} ${check}` } });
        for (const value of ['未测试', '通过', '失败']) select.createEl('option', { text: value, value });
        select.addEventListener('change', () => this.record(`人工记录 · ${route} · ${check}：${select.value}`));
      }
    }
    const logLabel = body.createEl('label');
    logLabel.createEl('span', { text: '验证记录（本次会话，可选中复制）' });
    this.logEl = logLabel.createEl('textarea', { cls: 'reader-os-weread-log', attr: { readonly: '', rows: '6' } });
    this.events = [`${this.options.environment}`, `Web Viewer：${viewerStatus}`, '所有登录、翻页和会话恢复项目初始为未测试。'];
    this.renderLog();
  }

  async onClose(): Promise<void> {
    this.closed = true;
    this.stopFrame();
    this.contentEl.empty();
    this.statusEl = this.frameSlot = this.logEl = null;
    this.launchButtons = [];
  }

  private button(parent: HTMLElement, text: string, action: () => void, primary = false): HTMLButtonElement {
    const button = parent.createEl('button', { text, cls: primary ? 'mod-cta' : '', attr: { type: 'button' } });
    button.addEventListener('click', action);
    return button;
  }

  private async launch(action: () => Promise<WeReadPocLaunchResult>, index: number): Promise<void> {
    const button = this.launchButtons[index];
    if (this.closed || !button || button.disabled || !this.options.isEnabled()) return;
    button.disabled = true;
    try {
      const result = await action();
      if (!this.closed) this.status(result.message);
    } catch {
      if (!this.closed) this.status('打开失败。请重试外部浏览器，或手动访问 https://weread.qq.com/web/shelf。');
    } finally {
      button.disabled = false;
    }
  }

  private startFrame(): void {
    if (this.closed || !this.options.isEnabled() || !this.frameSlot) return;
    this.stopFrame();
    const frame = this.frameSlot.createEl('iframe', {
      attr: { title: '微信读书官方网页内嵌探针', sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups', referrerpolicy: 'no-referrer' },
    });
    this.frame = frame;
    frame.addEventListener('load', () => {
      if (this.frame !== frame) return;
      this.status('iframe 已触发加载事件；不代表登录或阅读成功。请确认下方是否显示官方页面。');
    });
    frame.addEventListener('error', () => {
      if (this.frame !== frame) return;
      this.status('iframe 加载异常。无法自动区分网络和网页策略限制，请改用 Web Viewer 或外部浏览器。');
    });
    this.status('正在尝试官方网页内嵌；不读取跨源内容，不绕过安全策略。');
    frame.src = WEREAD_SHELF_URL;
    this.timeout = setTimeout(() => {
      this.timeout = null;
      if (this.frame === frame) this.status('无法自动判断内嵌是否可用；请人工确认页面、扫码和翻页。空白或受限时可停止内嵌，改用浏览器。');
    }, 12000);
  }

  private stopFrame(): void {
    if (this.timeout !== null) clearTimeout(this.timeout);
    this.timeout = null;
    const old = this.frame;
    this.frame = null;
    if (old) { old.src = 'about:blank'; old.remove(); }
  }
  private status(text: string): void {
    if (this.closed) return;
    if (this.statusEl) this.statusEl.textContent = text;
    this.record(text);
  }
  private record(text: string): void {
    if (this.closed) return;
    this.events.push(`${new Date().toLocaleTimeString()} · ${text}`);
    this.events = this.events.slice(-50);
    this.renderLog();
  }
  private renderLog(): void { if (this.logEl) this.logEl.value = this.events.join('\n'); }
}
