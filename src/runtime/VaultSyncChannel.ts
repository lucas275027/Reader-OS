import type { VaultSyncRequest } from "../import/VaultInventorySync";
export class VaultSyncChannel {
  ready = false;
  private sequence = 0;
  private pending = new Map<
    string,
    {
      resolve: (value: any) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  private listener = (event: MessageEvent) => this.handle(event);
  constructor(
    private frame: () => HTMLIFrameElement | null,
    private origin: string,
    private refresh: (force: boolean) => void,
  ) {
    window.addEventListener("message", this.listener);
  }
  handle(event: MessageEvent): void {
    const target = this.frame()?.contentWindow;
    if (!target || event.source !== target || event.origin !== this.origin)
      return;
    const data = event.data;
    if (data?.type === "reader-center:refresh-library") {
      this.ready = true;
      this.refresh(data.force === true);
      return;
    }
    if (data?.type === "reader-center:library-closed") {
      this.reset();
      return;
    }
    if (
      data?.type !== "reader-center:vault-reply" ||
      typeof data.requestId !== "string"
    )
      return;
    const pending = this.pending.get(data.requestId);
    if (!pending) return;
    this.pending.delete(data.requestId);
    clearTimeout(pending.timer);
    if (typeof data.error === "string") pending.reject(new Error(data.error));
    else pending.resolve(data.result || {});
  }
  request(request: VaultSyncRequest): Promise<any> {
    const target = this.frame()?.contentWindow;
    if (!this.ready || !target)
      return Promise.reject(new Error("Bookshelf closed; refresh deferred"));
    const requestId = `vault-${Date.now()}-${++this.sequence}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error("Bookshelf refresh timed out"));
      }, 120_000);
      this.pending.set(requestId, { resolve, reject, timer });
      try {
        target.postMessage(
          { type: "reader-center:vault-sync", requestId, ...request },
          this.origin,
          request.files?.map((f) => f.data) || [],
        );
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(error);
      }
    });
  }
  status(busy: boolean, error?: string): void {
    this.frame()?.contentWindow?.postMessage(
      { type: "reader-center:vault-status", busy, error },
      this.origin,
    );
  }
  reset(): void {
    this.ready = false;
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error("Bookshelf closed; refresh deferred"));
    }
    this.pending.clear();
  }
  dispose(): void {
    window.removeEventListener("message", this.listener);
    this.reset();
  }
}
