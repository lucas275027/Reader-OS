import { DEFAULT_READER_DATA_FOLDER, readerDataPaths, folderAncestors } from '../storage/ReaderDataPaths';
import {createHash} from 'node:crypto';
import {
  isBookInBooksFolder,
  isSupportedVaultBook,
} from "./VaultBookImport";

export interface VaultBookFile {
  path: string;
  name: string;
  stat: { size: number; mtime?: number };
}

export interface BookVault {
  getAbstractFileByPath(path: string): { path: string } | null;
  getFiles(): VaultBookFile[];
  createFolder(path: string): Promise<unknown>;
  readBinary(file: VaultBookFile): Promise<ArrayBuffer>;
  createBinary(path: string, data: ArrayBuffer): Promise<VaultBookFile>;
}

export interface IncomingBookFile {
  name: string;
  data: ArrayBuffer;
}

function equalBytes(left: ArrayBuffer, right: ArrayBuffer): boolean {
  if (left.byteLength !== right.byteLength) return false;
  const leftBytes = new Uint8Array(left);
  const rightBytes = new Uint8Array(right);
  for (let index = 0; index < leftBytes.length; index += 1) {
    if (leftBytes[index] !== rightBytes[index]) return false;
  }
  return true;
}

function safeFileName(name: string): string {
  return name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_");
}

function collisionName(name: string, suffix: number): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return `${name} (${suffix})`;
  return `${name.slice(0, dot)} (${suffix})${name.slice(dot)}`;
}

export class VaultBookStore {
  private hashes=new Map<string,{size:number;mtime:number;md5:string}>();
  private folderReady: Promise<void> | null = null;
  private writesPaused = false;
  pauseWrites(): void { this.writesPaused = true; }
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(private readonly vault: BookVault, private readonly root = DEFAULT_READER_DATA_FOLDER) {}

  get folderAliases(): string[] { return readerDataPaths(this.root).bookAliases; }
  async settled(): Promise<void> { await this.writeQueue; }

  private importFolder(): string {
    const paths = readerDataPaths(this.root);
    return this.vault.getAbstractFileByPath(paths.bookAliases[1]) ? paths.bookAliases[1] : paths.books;
  }

  async hasBookHash(md5:string):Promise<boolean> {
    await this.writeQueue;
    for(const file of this.listBooks()) {
      const cached=this.hashes.get(file.path);
      const hash=file.stat.mtime!==undefined&&cached?.size===file.stat.size&&cached.mtime===file.stat.mtime?cached.md5:createHash('md5').update(new Uint8Array(await this.vault.readBinary(file))).digest('hex');
      if(file.stat.mtime!==undefined)this.hashes.set(file.path,{size:file.stat.size,mtime:file.stat.mtime,md5:hash});
      if(hash===md5)return true;
    }
    return false;
  }

  ensureFolder(): Promise<void> {
    if (!this.folderReady) {
      this.folderReady = (async () => {
        for (const folder of folderAncestors(this.importFolder())) {
          if (!this.vault.getAbstractFileByPath(folder)) {
            await this.vault.createFolder(folder);
          }
        }
      })().catch((error) => {
        this.folderReady = null;
        throw error;
      });
    }
    return this.folderReady;
  }

  listBooks(): VaultBookFile[] {
    return this.vault.getFiles().filter((file) => isBookInBooksFolder(file.path, this.root));
  }

  saveBooks(files: IncomingBookFile[]): Promise<VaultBookFile[]> {
    if (this.writesPaused) return Promise.reject(new Error('阅读数据正在移动，请稍后重试'));
    const result = this.writeQueue.then(() => this.saveBooksNow(files));
    this.writeQueue = result.catch(() => undefined);
    return result;
  }

  private async saveBooksNow(files: IncomingBookFile[]): Promise<VaultBookFile[]> {
    await this.ensureFolder();
    const saved: VaultBookFile[] = [];
    for (const incoming of files) {
      const name = safeFileName(incoming.name);
      if (!name || !isSupportedVaultBook(name)) {
        throw new Error(`不支持的图书格式：${incoming.name}`);
      }
      for (let suffix = 1; ; suffix += 1) {
        const candidateName = suffix === 1 ? name : collisionName(name, suffix);
        const path = `${this.importFolder()}/${candidateName}`;
        const entry = this.vault.getAbstractFileByPath(path);
        if (!entry) {
          saved.push(await this.vault.createBinary(path, incoming.data));
          break;
        }
        const existing = this.vault.getFiles().find((file) => file.path === path);
        if (existing && equalBytes(await this.vault.readBinary(existing), incoming.data)) {
          saved.push(existing);
          break;
        }
      }
    }
    return saved;
  }
}
