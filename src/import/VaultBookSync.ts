import {
  isBookInBooksFolder,
  partitionVaultBookBatches,
} from "./VaultBookImport";
import type { VaultBookFile } from "./VaultBookStore";
import { VaultBookStore } from "./VaultBookStore";

export interface SyncedBookFile {
  name: string;
  data: ArrayBuffer;
}

export class VaultBookSync {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly store: VaultBookStore,
    private readonly readBinary: (file: VaultBookFile) => Promise<ArrayBuffer>,
    private readonly importFiles: (files: SyncedBookFile[]) => Promise<void>,
  ) {}

  syncAll(): Promise<void> {
    return this.enqueue(async () => {
      await this.store.ensureFolder();
      const candidates = this.store
        .listBooks()
        .sort((left, right) => left.path.localeCompare(right.path))
        .map((file) => ({ file, name: file.name, size: file.stat.size }));
      for (const batch of partitionVaultBookBatches(candidates)) {
        const payloads = await Promise.all(
          batch.map(async ({ file }) => ({
            name: file.name,
            data: await this.readBinary(file),
          })),
        );
        await this.importFiles(payloads);
      }
    });
  }

  syncFile(file: VaultBookFile): Promise<boolean> {
    if (!isBookInBooksFolder(file.path)) return Promise.resolve(false);
    return this.enqueue(async () => {
      await this.importFiles([
        { name: file.name, data: await this.readBinary(file) },
      ]);
      return true;
    });
  }

  private enqueue<T>(action: () => Promise<T>): Promise<T> {
    const result = this.queue.then(action);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
