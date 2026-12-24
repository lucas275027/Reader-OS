import { TFile, type Vault } from "obsidian";
import { ensureVaultFolder } from "./ensureVaultFolder";
import type {
  BookVault,
  VaultBookFile,
} from "./VaultBookStore";

export function createObsidianBookVault(vault: Vault): BookVault {
  const resolveFile = (file: VaultBookFile): TFile => {
    const entry = vault.getAbstractFileByPath(file.path);
    if (!(entry instanceof TFile)) {
      throw new Error(`Book file is unavailable: ${file.path}`);
    }
    return entry;
  };
  return {
    getAbstractFileByPath: (path) => vault.getAbstractFileByPath(path),
    getFiles: () => vault.getFiles(),
    createFolder: (path) => ensureVaultFolder(vault, path),
    readBinary: async (file) => vault.readBinary(resolveFile(file)),
    createBinary: (path, data) => vault.createBinary(path, data),
  };
}
