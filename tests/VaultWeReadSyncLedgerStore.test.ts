import { describe, expect, it } from "vitest";
import {
  type WeReadLedgerVault,
  VaultWeReadSyncLedgerStore,
} from "../src/weread/VaultWeReadSyncLedgerStore";

function createVault(): WeReadLedgerVault & { files: Map<string, string> } {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  return {
    files,
    getAbstractFileByPath: (path) =>
      files.has(path) || folders.has(path) ? { path } : null,
    createFolder: async (path) => void folders.add(path),
    read: async (file) => files.get(file.path) ?? "",
    create: async (path, data) => {
      if (files.has(path)) throw new Error(`Exists: ${path}`);
      files.set(path, data);
      return { path };
    },
    modify: async (file, data) => void files.set(file.path, data),
  };
}

describe("VaultWeReadSyncLedgerStore", () => {
  it("creates and persists a credential-free ledger under Reader Center/Sync", async () => {
    const vault = createVault();
    const store = new VaultWeReadSyncLedgerStore(vault, () => 1_787_000_000_000);
    const ledger = await store.load();
    ledger.bindBook("local", "remote", "manual");

    await store.save(ledger);

    const raw = vault.files.get("Reader Center/Sync/weread-ledger.json") ?? "";
    expect(JSON.parse(raw).bindings.local.remoteBookId).toBe("remote");
    expect(raw).not.toContain("apiKey");
    expect(raw).not.toContain("cookie");
  });

  it("backs up corrupt JSON before resetting the ledger", async () => {
    const vault = createVault();
    vault.files.set("Reader Center/Sync/weread-ledger.json", "{broken");
    const store = new VaultWeReadSyncLedgerStore(vault, () => 1_787_000_000_000);

    const ledger = await store.load();

    expect(ledger.toJSON()).toEqual({ version: 1, bindings: {}, annotations: {} });
    expect(
      vault.files.get(
        "Reader Center/Sync/weread-ledger.corrupt-1787000000000.json",
      ),
    ).toBe("{broken");
    expect(() =>
      JSON.parse(vault.files.get("Reader Center/Sync/weread-ledger.json") ?? ""),
    ).not.toThrow();
  });
});
