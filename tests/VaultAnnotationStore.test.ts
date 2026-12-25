import { describe, expect, it } from "vitest";
import type { ReaderCenterAnnotation } from "../src/runtime/ReaderCenterProtocol";
import {
  type AnnotationVault,
  VaultAnnotationStore,
} from "../src/annotations/VaultAnnotationStore";

function createVault(): AnnotationVault & { files: Map<string, string> } {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  return {
    files,
    getMarkdownFiles() {
      return [...files.keys()].map((path) => ({ path }));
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
    async rename(file, path) {
      const content=files.get(file.path);if(content===undefined||files.has(path))throw Error("rename collision");files.delete(file.path);files.set(path,content);file.path=path;
    },
    async modify(file, data) {
      await Promise.resolve();
      files.set(file.path, data);
    },
  };
}

const base: ReaderCenterAnnotation = {
  id: "first",
  bookKey: "book-key",
  bookTitle: "一本书",
  bookAuthor: "作者",
  bookPublisher: "出版社",
  bookDescription: "书籍简介",
  bookFormat: "EPUB",
  chapter: "第一章",
  chapterIndex: 0,
  quote: "第一条",
  note: "",
  percentage: "1",
  color: "yellow",
  tags: [],
  cfi: "{}",
  range: "{}",
  createdAt: Date.UTC(2026, 7, 21, 7, 20),
  updatedAt: Date.now(),
};

describe("VaultAnnotationStore", () => {
  it("serializes concurrent writes so no annotation is lost", async () => {
    const vault = createVault();
    const store = new VaultAnnotationStore(vault);

    await Promise.all([
      store.upsert(base),
      store.upsert({ ...base, id: "second", quote: "第二条" }),
    ]);

    const markdown = [...vault.files.values()][0];
    expect(markdown).toContain("第一条");
    expect(markdown).toContain("第二条");
  });

  it("removes a deleted note from its per-book Markdown file", async () => {
    const vault = createVault();
    const store = new VaultAnnotationStore(vault);
    await store.upsert(base);

    await store.delete({
      id: base.id,
      bookKey: base.bookKey,
      bookTitle: base.bookTitle,
    });

    expect([...vault.files.values()][0]).not.toContain("第一条");
  });

  it("migrates legacy annotation files without needing to open each book", async () => {
    const vault = createVault();
    const path = "Reader Center/Annotations/旧书--old.md";
    vault.files.set(
      path,
      "# 旧书\n\n<!-- reader-center:annotation:old:start -->\n## 第一章\n\n> 划线\n\n^rc-old\n<!-- reader-center:location:legacy -->\n<!-- reader-center:annotation:old:end -->\n",
    );
    const store = new VaultAnnotationStore(vault);

    await store.migrateLegacyFiles();

    expect(vault.files.get(path)).toContain("> 划线");
    expect(vault.files.get(path)).not.toContain("reader-center:location:");
    expect(vault.files.get(path)).not.toContain("reader-center:annotation:");
  });
});

it('migrates the timestamp name once and continues writing by book identity after a title change',async()=>{
 const vault=createVault(),store=new VaultAnnotationStore(vault);
 const {upsertAnnotationMarkdown}=await import('../src/annotations/AnnotationMarkdown');
 const old='Reader Center/Annotations/一本书--book-key.md';
 vault.files.set(old,upsertAnnotationMarkdown('',base).replace('tags:', 'personal-status: "保留"\ntags:'));
 await store.migrateLegacyFiles();expect(vault.files.has(old)).toBe(false);
 expect(vault.files.has('Reader Center/Annotations/一本书.md')).toBe(true);
 await store.upsert({...base,id:'new',quote:'新增摘录',bookTitle:'改名后的书'});
 expect(vault.files.size).toBe(1);const content=[...vault.files.values()][0];
 expect(content).toContain('personal-status: "保留"');expect(content).toContain('新增摘录');expect(content).toContain('第一条');
 await store.delete({...base,id:'new',bookTitle:'任意旧标题'});expect([...vault.files.values()][0]).not.toContain('新增摘录');
});
it('never mixes two same-title books or overwrites an unrelated note',async()=>{
 const vault=createVault(),store=new VaultAnnotationStore(vault);
 vault.files.set('Reader Center/Annotations/一本书.md','用户自己的笔记');
 await Promise.all([store.upsert(base),store.upsert({...base,bookKey:'other-key',bookAuthor:'另一作者',quote:'另一本原文'})]);
 expect(vault.files.get('Reader Center/Annotations/一本书.md')).toBe('用户自己的笔记');
 expect(vault.files.size).toBe(3);
 const generated=[...vault.files.entries()].filter(([path])=>path!=='Reader Center/Annotations/一本书.md');
 expect(generated.some(([path])=>path.includes('作者'))).toBe(true);
 expect(generated.some(([,text])=>text.includes('第一条')&&text.includes('另一本原文'))).toBe(false);
});

it('keeps user-renamed journal names and rejects duplicate book identities without modifying either file',async()=>{
 const vault=createVault(),store=new VaultAnnotationStore(vault);
 const {upsertAnnotationMarkdown}=await import('../src/annotations/AnnotationMarkdown');
 const doc=upsertAnnotationMarkdown('',base),custom='Reader Center/Annotations/我的战略思考.md';vault.files.set(custom,doc);
 await store.migrateLegacyFiles();expect(vault.files.has(custom)).toBe(true);
 vault.files.set('Reader Center/Annotations/副本.md',doc);
 await expect(store.upsert({...base,id:'another'})).rejects.toThrow('多份阅读笔记');
 expect(vault.files.get(custom)).toBe(doc);expect(vault.files.get('Reader Center/Annotations/副本.md')).toBe(doc);
});
