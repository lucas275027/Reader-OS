import { describe, expect, it } from "vitest";
import type { ReaderCenterKnowledgeCard } from "../src/knowledge/KnowledgeCardModels";
import {
  type KnowledgeCardVault,
  VaultKnowledgeCardStore,
} from "../src/knowledge/VaultKnowledgeCardStore";
import { renderKnowledgeCardMarkdown } from "../src/knowledge/KnowledgeCardMarkdown";

function createVault(): KnowledgeCardVault & {
  files: Map<string, string>;
  deleted: string[];
} {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  const deleted: string[] = [];
  return {
    files,
    deleted,
    getMarkdownFiles() {
      return [...files.keys()].filter((path) => path.endsWith(".md")).map((path) => ({ path }));
    },
    getAbstractFileByPath(path) {
      return files.has(path) || folders.has(path) ? { path } : null;
    },
    async createFolder(path) {
      folders.add(path);
    },
    async read(file) {
      return files.get(file.path) ?? "";
    },
    async create(path, data) {
      files.set(path, data);
      return { path };
    },
    async modify(file, data) {
      files.set(file.path, data);
    },
    async delete(file) {
      deleted.push(file.path);
      files.delete(file.path);
    },
  };
}

const base: ReaderCenterKnowledgeCard = {
  id: "kc-1",
  title: "MECE 分解原则",
  statement: "不重不漏地拆解复杂问题。",
  reflection: "用于建立问题边界。",
  cardType: "method",
  tags: ["结构化思维"],
  sourceAnnotationIds: ["ann-1"],
  sourceBookKeys: ["book-1"],
  relatedCardIds: [],
  createdAt: Date.UTC(2026, 8, 10, 4, 0),
  updatedAt: Date.UTC(2026, 8, 10, 4, 1),
};

describe("VaultKnowledgeCardStore", () => {
  it("creates, updates, lists and deletes a card without touching annotations", async () => {
    const vault = createVault();
    vault.files.set("Reader Center/Annotations/source.md", "source annotation");
    const store = new VaultKnowledgeCardStore(vault);

    await store.upsert(base);
    expect(await store.get(base.id)).toEqual(base);

    await store.upsert({
      ...base,
      title: "MECE 原则",
      statement: "更新后的知识。",
      updatedAt: base.updatedAt + 1_000,
    });
    const cards = await store.list();
    expect(cards).toHaveLength(1);
    expect(cards[0].statement).toBe("更新后的知识。");

    await store.delete(base.id);
    expect(await store.get(base.id)).toBeNull();
    expect(vault.files.get("Reader Center/Annotations/source.md")).toBe("source annotation");
    expect(vault.deleted.every((path) => path.startsWith("Reader Center/Knowledge Cards/"))).toBe(true);
  });

  it("skips malformed files and excludes duplicate IDs from normal resolution", async () => {
    const vault = createVault();
    vault.files.set("Reader Center/Knowledge Cards/broken.md", "not a card");
    vault.files.set(
      "Reader Center/Knowledge Cards/a.md",
      renderKnowledgeCardMarkdown(base),
    );
    vault.files.set(
      "Reader Center/Knowledge Cards/b.md",
      renderKnowledgeCardMarkdown({ ...base, title: "duplicate" }),
    );
    const store = new VaultKnowledgeCardStore(vault);

    expect(await store.list()).toEqual([]);
    expect(await store.get(base.id)).toBeNull();
    expect(store.diagnostics()).toEqual({
      malformed: 1,
      duplicateIds: ["kc-1"],
    });
    await expect(store.upsert(base)).rejects.toThrow(/Duplicate Knowledge Card id/);
  });
});
