import { DEFAULT_READER_DATA_FOLDER, readerDataPaths, folderAncestors } from '../storage/ReaderDataPaths';
import {
  KNOWLEDGE_CARD_ROOT,
  knowledgeCardFilePath,
  parseKnowledgeCardMarkdown,
  renderKnowledgeCardMarkdown,
} from "./KnowledgeCardMarkdown";
import {
  normalizeKnowledgeCard,
  type ReaderCenterKnowledgeCard,
} from "./KnowledgeCardModels";

export interface KnowledgeCardVaultFile {
  path: string;
}

export interface KnowledgeCardVault {
  getAbstractFileByPath(path: string): KnowledgeCardVaultFile | null;
  getMarkdownFiles?: () => KnowledgeCardVaultFile[];
  createFolder(path: string): Promise<unknown>;
  read(file: KnowledgeCardVaultFile): Promise<string>;
  create(path: string, data: string): Promise<KnowledgeCardVaultFile>;
  modify(file: KnowledgeCardVaultFile, data: string): Promise<void>;
  delete(file: KnowledgeCardVaultFile): Promise<void>;
}

interface ScanResult {
  cards: ReaderCenterKnowledgeCard[];
  pathsById: Map<string, string[]>;
  malformed: number;
  duplicateIds: string[];
}

export class VaultKnowledgeCardStore {
  private readonly queues = new Map<string, Promise<void>>();
  private writesPaused = false;
  pauseWrites(): void { this.writesPaused = true; }
  private folderReady: Promise<void> | null = null;
  private lastDiagnostics = { malformed: 0, duplicateIds: [] as string[] };

  private readonly folder: string;
  constructor(private readonly vault: KnowledgeCardVault, root = DEFAULT_READER_DATA_FOLDER) { this.folder = readerDataPaths(root).cards; }
  async settled(): Promise<void> { await Promise.all(this.queues.values()); }

  async list(): Promise<ReaderCenterKnowledgeCard[]> {
    const scan = await this.scan();
    return scan.cards.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async get(id: string): Promise<ReaderCenterKnowledgeCard | null> {
    const normalizedId = id.trim();
    if (!normalizedId) return null;
    const scan = await this.scan();
    if (scan.duplicateIds.includes(normalizedId)) return null;
    return scan.cards.find((card) => card.id === normalizedId) ?? null;
  }

  upsert(card: ReaderCenterKnowledgeCard): Promise<void> {
    const normalized = normalizeKnowledgeCard(card);
    return this.enqueue(normalized.id, async () => {
      await this.ensureFolders();
      const scan = await this.scan();
      const existing = scan.pathsById.get(normalized.id) ?? [];
      if (existing.length > 1) {
        throw new Error(`Duplicate Knowledge Card id: ${normalized.id}`);
      }
      const markdown = renderKnowledgeCardMarkdown(normalized);
      if (existing.length === 1) {
        const file = this.vault.getAbstractFileByPath(existing[0]);
        if (!file) throw new Error(`Knowledge Card file is unavailable: ${existing[0]}`);
        await this.vault.modify(file, markdown);
        return;
      }
      await this.vault.create(knowledgeCardFilePath(normalized, this.folder), markdown);
    });
  }

  delete(id: string): Promise<void> {
    const normalizedId = id.trim();
    if (!normalizedId) return Promise.resolve();
    return this.enqueue(normalizedId, async () => {
      const scan = await this.scan();
      const matches = scan.pathsById.get(normalizedId) ?? [];
      if (matches.length > 1) {
        throw new Error(`Duplicate Knowledge Card id: ${normalizedId}`);
      }
      if (matches.length === 0) return;
      const file = this.vault.getAbstractFileByPath(matches[0]);
      if (file) await this.vault.delete(file);
    });
  }

  diagnostics(): { malformed: number; duplicateIds: string[] } {
    return {
      malformed: this.lastDiagnostics.malformed,
      duplicateIds: [...this.lastDiagnostics.duplicateIds],
    };
  }

  private async scan(): Promise<ScanResult> {
    const files =
      this.vault
        .getMarkdownFiles?.()
        .filter(
          (file) =>
            file.path.startsWith(`${this.folder}/`) &&
            file.path.endsWith(".md"),
        ) ?? [];
    const entries: Array<{ card: ReaderCenterKnowledgeCard; path: string }> = [];
    let malformed = 0;
    for (const file of files) {
      const card = parseKnowledgeCardMarkdown(await this.vault.read(file));
      if (!card) {
        malformed += 1;
        continue;
      }
      entries.push({ card, path: file.path });
    }

    const pathsById = new Map<string, string[]>();
    for (const entry of entries) {
      const paths = pathsById.get(entry.card.id) ?? [];
      paths.push(entry.path);
      pathsById.set(entry.card.id, paths);
    }
    const duplicateIds = [...pathsById.entries()]
      .filter(([, paths]) => paths.length > 1)
      .map(([id]) => id)
      .sort();
    const duplicates = new Set(duplicateIds);
    const cards = entries
      .filter((entry) => !duplicates.has(entry.card.id))
      .map((entry) => entry.card);

    this.lastDiagnostics = { malformed, duplicateIds };
    return { cards, pathsById, malformed, duplicateIds };
  }

  private ensureFolders(): Promise<void> {
    if (!this.folderReady) {
      this.folderReady = (async () => {
        for (const folder of folderAncestors(this.folder)) {
          if (!this.vault.getAbstractFileByPath(folder)) {
            await this.vault.createFolder(folder);
          }
        }
      })();
    }
    return this.folderReady;
  }

  private enqueue(id: string, action: () => Promise<void>): Promise<void> {
    if (this.writesPaused) return Promise.reject(new Error('阅读数据正在移动，请稍后重试'));
    const previous = this.queues.get(id) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(action);
    this.queues.set(id, current);
    const cleanup = () => {
      if (this.queues.get(id) === current) this.queues.delete(id);
    };
    void current.then(cleanup, cleanup);
    return current;
  }
}
