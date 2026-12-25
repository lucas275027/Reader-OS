import { describe, expect, it } from "vitest";
import {
  type BookVault,
  type VaultBookFile,
  VaultBookStore,
} from "../src/import/VaultBookStore";

class MemoryBookVault implements BookVault {
  readonly folders = new Set<string>();
  readonly files = new Map<string, { file: VaultBookFile; data: ArrayBuffer }>();

  getAbstractFileByPath(path: string): { path: string } | null {
    return this.files.get(path)?.file ??
      (this.folders.has(path) ? { path } : null);
  }

  getFiles(): VaultBookFile[] {
    return [...this.files.values()].map((entry) => entry.file);
  }

  async createFolder(path: string): Promise<void> {
    this.folders.add(path);
  }

  async readBinary(file: VaultBookFile): Promise<ArrayBuffer> {
    const stored = this.files.get(file.path);
    if (!stored) throw new Error(`Missing file: ${file.path}`);
    return stored.data.slice(0);
  }

  async createBinary(path: string, data: ArrayBuffer): Promise<VaultBookFile> {
    if (this.getAbstractFileByPath(path)) throw new Error(`Exists: ${path}`);
    const name = path.split("/").pop() ?? path;
    const file = { path, name, stat: { size: data.byteLength } };
    this.files.set(path, { file, data: data.slice(0) });
    return file;
  }
}

function bytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

describe("VaultBookStore", () => {
  it("creates Reader Center and Books folders once", async () => {
    const vault = new MemoryBookVault();
    const store = new VaultBookStore(vault);

    await store.ensureFolder();
    await store.ensureFolder();

    expect(vault.folders).toEqual(
      new Set(["Reader Center", "Reader Center/Books"]),
    );
  });

  it("lists only supported files below Books", async () => {
    const vault = new MemoryBookVault();
    await vault.createBinary("Reader Center/Books/one.epub", bytes(1));
    await vault.createBinary("Reader Center/Books/topic/two.PDF", bytes(2));
    await vault.createBinary("Downloads/three.epub", bytes(3));
    await vault.createBinary("Reader Center/Books/cover.png", bytes(4));

    expect(new VaultBookStore(vault).listBooks().map((file) => file.path)).toEqual([
      "Reader Center/Books/one.epub",
      "Reader Center/Books/topic/two.PDF",
    ]);
  });

  it("reuses identical content and never overwrites a different same-name book", async () => {
    const vault = new MemoryBookVault();
    const store = new VaultBookStore(vault);

    const first = await store.saveBooks([{ name: "Title.epub", data: bytes(1, 2) }]);
    const same = await store.saveBooks([{ name: "Title.epub", data: bytes(1, 2) }]);
    const collision = await store.saveBooks([{ name: "Title.epub", data: bytes(9) }]);

    expect(first[0]?.path).toBe("Reader Center/Books/Title.epub");
    expect(same[0]?.path).toBe("Reader Center/Books/Title.epub");
    expect(collision[0]?.path).toBe("Reader Center/Books/Title (2).epub");
    expect(new Uint8Array(await vault.readBinary(first[0]!))).toEqual(
      new Uint8Array([1, 2]),
    );
  });

  it("sanitizes path separators and rejects unsupported imports", async () => {
    const store = new VaultBookStore(new MemoryBookVault());

    const saved = await store.saveBooks([
      { name: "../unsafe\\book.epub", data: bytes(1) },
    ]);

    expect(saved[0]?.path).toBe("Reader Center/Books/.._unsafe_book.epub");
    await expect(
      store.saveBooks([{ name: "script.exe", data: bytes(1) }]),
    ).rejects.toThrow("不支持的图书格式");
  });
});

it('imports into an existing book folder and verifies the original without a shelf refresh',async()=>{
 const vault=new MemoryBookVault();await vault.createFolder('Reader Center/book');
 const store=new VaultBookStore(vault);
 await store.saveBooks([{name:'new.epub',data:new TextEncoder().encode('abc').buffer}]);
 expect(store.listBooks()[0].path).toBe('Reader Center/book/new.epub');
 expect(await store.hasBookHash('900150983cd24fb0d6963f7d28e17f72')).toBe(true);
 expect(await store.hasBookHash('a'.repeat(32))).toBe(false);
 expect(vault.folders.has('Reader Center/Books')).toBe(false);
});

it('imports into a nested configured folder and stops accepting writes during migration', async () => {
 const vault=new MemoryBookVault(), store=new VaultBookStore(vault,'30 Resources/Reader Center');
 const accepted=store.saveBooks([{name:'test.epub',data:bytes(1)}]);
 store.pauseWrites();
 await store.settled();await accepted;
 expect(store.listBooks()[0].path).toBe('30 Resources/Reader Center/Books/test.epub');
 expect(vault.folders.has('Reader Center')).toBe(false);
 await expect(store.saveBooks([{name:'late.epub',data:bytes(2)}])).rejects.toThrow('移动');
 expect(store.listBooks()).toHaveLength(1);
});
