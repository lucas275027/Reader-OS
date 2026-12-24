import type { WeReadPocSettings } from './WeReadPocSettings';

export const WEREAD_SHELF_URL = 'https://weread.qq.com/web/shelf';
export type WebViewerStatus = 'enabled' | 'disabled' | 'unknown';
export interface WeReadPocLaunchResult {
  route: 'web-viewer' | 'browser';
  message: string;
}

/** Optional PRIVATE capability probe. Unknown shape means unavailable, never enable it. */
export function detectWebViewerStatus(app: unknown): WebViewerStatus {
  try {
    const enabled = (app as { internalPlugins?: { plugins?: { webviewer?: { enabled?: unknown } } } })
      ?.internalPlugins?.plugins?.webviewer?.enabled;
    return enabled === true ? 'enabled' : enabled === false ? 'disabled' : 'unknown';
  } catch {
    return 'unknown';
  }
}

interface Options {
  targetUrl?: string;
  getSettings: () => WeReadPocSettings;
  getWebViewerStatus: () => WebViewerStatus;
  openWebViewer: (url: string, signal: AbortSignal) => Promise<boolean>;
  openBrowser: (url: string) => Promise<void>;
}

/** This launches a page; it makes no claim about page content, login or reading. */
export class WeReadPocLauncher {
  private pending: Promise<WeReadPocLaunchResult> | null = null;
  private pendingBrowser: Promise<WeReadPocLaunchResult> | null = null;
  private browserForShelf: Promise<WeReadPocLaunchResult> | null = null;
  private viewerAbort: AbortController | null = null;
  private disposed = false;
  constructor(private readonly options: Options) {}

  dispose(): void {
    this.disposed = true;
    this.viewerAbort?.abort();
  }

  openShelf(): Promise<WeReadPocLaunchResult> {
    try { this.ensureEnabled(); } catch (error) { return Promise.reject(error); }
    if (!this.pending) {
      this.pending = this.launch().finally(() => { this.pending = null; this.browserForShelf = null; });
    }
    return this.pending;
  }

  openBrowser(): Promise<WeReadPocLaunchResult> {
    try { this.ensureEnabled(); } catch (error) { return Promise.reject(error); }
    const request = this.startBrowser(true);
    if (this.pending) {
      // An explicit browser choice supersedes a pending viewer attempt. Reuse its
      // result so a later viewer timeout cannot open a second browser window.
      this.browserForShelf = request;
      this.viewerAbort?.abort();
    }
    return request;
  }

  private url(): string {
    const url=new URL(this.options.targetUrl??WEREAD_SHELF_URL);
    if(url.protocol!=='https:'||url.hostname!=='weread.qq.com'||url.username||url.password||(url.port&&url.port!=='443'))throw new Error('微信读书链接不可信');
    return url.href;
  }

  private ensureEnabled(): void {
    if (this.disposed) throw new Error('微信读书 PoC 已停用');
    if (!this.options.getSettings().enabled) throw new Error('微信读书 PoC 未开启');
  }

  private async tryViewer(): Promise<boolean> {
    const controller = new AbortController();
    this.viewerAbort = controller;
    const canceled = new Promise<boolean>(resolve => controller.signal.addEventListener('abort', () => resolve(false), { once: true }));
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      return await Promise.race([this.options.openWebViewer(this.url(), controller.signal), canceled]);
    } finally {
      clearTimeout(timeout);
      controller.abort();
      if (this.viewerAbort === controller) this.viewerAbort = null;
    }
  }

  private async launch(): Promise<WeReadPocLaunchResult> {
    const settings = this.options.getSettings();
    if (settings.experimentalWebViewer && this.options.getWebViewerStatus() === 'enabled') {
      try {
        if (await this.tryViewer()) {
          this.ensureEnabled();
          return { route: 'web-viewer', message: '已发起 Web Viewer 独立标签页打开；页面、扫码和阅读仍待人工验证。' };
        }
      } catch {
        // Host errors can include navigation/session details. Never forward them.
      }
    }
    this.ensureEnabled();
    return this.browserForShelf ?? this.startBrowser(false);
  }

  private startBrowser(browserOnly: boolean): Promise<WeReadPocLaunchResult> {
    if (!this.pendingBrowser) {
      this.pendingBrowser = this.launchBrowser(browserOnly).finally(() => { this.pendingBrowser = null; });
    }
    return this.pendingBrowser;
  }

  private async launchBrowser(browserOnly: boolean): Promise<WeReadPocLaunchResult> {
    this.ensureEnabled();
    try {
      await this.options.openBrowser(this.url());
    } catch {
      throw new Error('无法打开外部浏览器，请重试或手动访问 https://weread.qq.com/web/shelf');
    }
    return {
      route: 'browser',
      message: browserOnly ? '已请求外部浏览器打开官方书架；登录与阅读请在浏览器确认。'
        : 'Web Viewer 实验适配未启用、不可用或打开失败；已请求外部浏览器打开官方书架。',
    };
  }
}
