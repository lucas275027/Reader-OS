import { DEFAULT_READER_DATA_FOLDER, readerDataPaths, folderAncestors } from '../storage/ReaderDataPaths';
import {
  createEmptyWeReadLedger,
  parseWeReadLedger,
  WeReadSyncLedger,
} from "./WeReadSyncLedger";

export const WEREAD_SYNC_FOLDER = "Reader Center/Sync";
export const WEREAD_LEDGER_PATH = `${WEREAD_SYNC_FOLDER}/weread-ledger.json`;

export interface WeReadLedgerFile {
  path: string;
}

export interface WeReadLedgerVault {
  getAbstractFileByPath(path: string): WeReadLedgerFile | null;
  createFolder(path: string): Promise<unknown>;
  read(file: WeReadLedgerFile): Promise<string>;
  create(path: string, data: string): Promise<WeReadLedgerFile>;
  modify(file: WeReadLedgerFile, data: string): Promise<void>;
}

function serialize(ledger: WeReadSyncLedger): string {
  return `${JSON.stringify(ledger.toJSON(), null, 2)}\n`;
}

export class VaultWeReadSyncLedgerStore {
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly vault: WeReadLedgerVault,
    private readonly now: () => number = Date.now,
    private readonly root = DEFAULT_READER_DATA_FOLDER,
  ) {}

  private get folder(): string { return readerDataPaths(this.root).sync; }
  private get path(): string { return `${this.folder}/weread-ledger.json`; }

  async load(): Promise<WeReadSyncLedger> {
    await this.ensureFolders();
    const file = this.vault.getAbstractFileByPath(this.path);
    if (!file) {
      const ledger = new WeReadSyncLedger(createEmptyWeReadLedger());
      await this.vault.create(this.path, serialize(ledger));
      return ledger;
    }
    const raw = await this.vault.read(file);
    try {
      return new WeReadSyncLedger(parseWeReadLedger(JSON.parse(raw)));
    } catch {
      await this.backupCorrupt(raw);
      const ledger = new WeReadSyncLedger(createEmptyWeReadLedger());
      await this.vault.modify(file, serialize(ledger));
      return ledger;
    }
  }

  save(ledger: WeReadSyncLedger): Promise<void> {
    const action = this.queue.catch(() => undefined).then(async () => {
      await this.ensureFolders();
      const file = this.vault.getAbstractFileByPath(this.path);
      if (file) {
        await this.vault.modify(file, serialize(ledger));
      } else {
        await this.vault.create(this.path, serialize(ledger));
      }
    });
    this.queue = action;
    return action;
  }

  private async ensureFolders(): Promise<void> {
    for (const folder of folderAncestors(this.folder)) {
      if (!this.vault.getAbstractFileByPath(folder)) {
        await this.vault.createFolder(folder);
      }
    }
  }

  private async backupCorrupt(raw: string): Promise<void> {
    const stem = `${this.folder}/weread-ledger.corrupt-${this.now()}`;
    let path = `${stem}.json`;
    let suffix = 2;
    while (this.vault.getAbstractFileByPath(path)) {
      path = `${stem}-${suffix}.json`;
      suffix += 1;
    }
    await this.vault.create(path, raw);
  }
}
