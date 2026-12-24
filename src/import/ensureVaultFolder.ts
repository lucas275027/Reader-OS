interface FolderVault {
  adapter: { stat(path: string): Promise<{ type: string } | null> };
  createFolder(path: string): Promise<unknown>;
}

/** The disk is authoritative while Obsidian's cold-start index is still loading. */
export async function ensureVaultFolder(vault: FolderVault, path: string): Promise<void> {
  const existing = await vault.adapter.stat(path);
  if (existing?.type === "folder") return;
  if (existing) throw new Error(`Vault path is not a folder: ${path}`);

  try {
    await vault.createFolder(path);
  } catch (error) {
    // Another initializer may have created it since stat. Never swallow a
    // permission error (or a file collision) just because creation failed.
    const after = await vault.adapter.stat(path).catch(() => null);
    if (after?.type !== "folder") throw error;
  }
}
