type SettingsStore = {
  getReaderConfig: (key: string) => string;
  setReaderConfig: (key: string, value: string) => unknown;
};
/** Existing ConfigService fields remain the persistence contract. */
export function saveSettings(store: SettingsStore, changes: Record<string, string>) {
  const entries = Object.entries(changes),
    before = new Map(entries.map(([key]) => [key, store.getReaderConfig(key)]));
  try {
    for (const [key, value] of entries) store.setReaderConfig(key, value);
  } catch (reason) {
    let rollbackFailed = false;
    for (const [key, value] of before) try {
      store.setReaderConfig(key, value);
    } catch {
      rollbackFailed = true;
    }
    if (rollbackFailed) throw new Error((reason instanceof Error ? reason.message : '保存失败') + '；恢复原配置失败，请重新打开设置检查。');
    throw reason;
  }
}
