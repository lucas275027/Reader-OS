import type {ReaderStateSnapshot} from './VaultReaderStateStore';
import type {BookMetadataSnapshot} from "./VaultBookMetadataStore";
import type { VaultBookFile } from "./VaultBookStore";
import { createHash } from "node:crypto";
import { partitionVaultBookBatches } from "./VaultBookImport";

export interface VaultInventoryEntry {
  path: string;
  name: string;
  size: number;
  md5: string;
}
export interface VaultSyncRequest {
  action: "plan" | "import" | "commit" | "metadata" | "reader-state";
  metadata?: BookMetadataSnapshot;
  states?:ReaderStateSnapshot[];
  phase?:"before"|"after";
  entries?: VaultInventoryEntry[];
  files?: Array<{ name: string; data: ArrayBuffer }>;
}

const digest = (data: ArrayBuffer): string =>
  createHash("md5").update(new Uint8Array(data)).digest("hex");
const signature = (files: VaultBookFile[]): string =>
  JSON.stringify(files.map((f) => [f.path, f.stat.size, f.stat.mtime]).sort());

/** Only a complete, acknowledged scan may replace the bookshelf inventory. */
export class VaultInventorySync {
  private inFlight: Promise<void> | null = null;
  private hashes = new Map<
    string,
    { size: number; mtime: number; md5: string }
  >();
  constructor(
    private list: () => VaultBookFile[],
    private read: (file: VaultBookFile) => Promise<ArrayBuffer>,
    private request: (
      request: VaultSyncRequest,
    ) => Promise<{ needed?: string[] }>,
    private afterCommit?: (entries:VaultInventoryEntry[])=>Promise<void>,
  ) {}
  sync(force = false): Promise<void> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.run(force).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }
  private async run(force: boolean): Promise<void> {
    const files = this.list()
      .map((f) => ({ ...f, stat: { ...f.stat } }))
      .sort((a, b) => a.path.localeCompare(b.path));
    const snapshot = signature(files);
    const entries: VaultInventoryEntry[] = [];
    for (const file of files) {
      const cached = this.hashes.get(file.path);
      const md5 =
        !force &&
        file.stat.mtime !== undefined &&
        cached?.size === file.stat.size &&
        cached.mtime === file.stat.mtime
          ? cached.md5
          : digest(await this.read(file));
      if (file.stat.mtime !== undefined)
        this.hashes.set(file.path, {
          size: file.stat.size,
          mtime: file.stat.mtime,
          md5,
        });
      entries.push({
        path: file.path,
        name: file.name,
        size: file.stat.size,
        md5,
      });
    }
    const assertCurrent = () => {
      if (signature(this.list()) !== snapshot)
        throw new Error("Books changed during refresh; retry required");
    };
    assertCurrent();
    const { needed } = await this.request({ action: "plan", entries });
    if (!Array.isArray(needed) || needed.some((h) => typeof h !== "string"))
      throw new Error("Invalid bookshelf refresh response");
    const candidates = entries.filter((e) => needed.includes(e.md5));
    for (const batch of partitionVaultBookBatches(candidates)) {
      const payload = [];
      for (const entry of batch) {
        const file = files.find((f) => f.path === entry.path)!;
        const data = await this.read(file);
        if (digest(data) !== entry.md5)
          throw new Error("Books changed during refresh; retry required");
        payload.push({ name: entry.name, data });
      }
      assertCurrent();
      await this.request({ action: "import", files: payload });
    }
    assertCurrent();
    await this.request({ action: "commit", entries });
    await this.afterCommit?.(entries);
    const paths = new Set(files.map((f) => f.path));
    for (const path of this.hashes.keys())
      if (!paths.has(path)) this.hashes.delete(path);
  }
}
