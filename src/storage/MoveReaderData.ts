import { folderAncestors, normalizeReaderDataFolder } from './ReaderDataPaths';

export interface ReaderDataMover {
  exists(path: string): boolean;
  createFolder(path: string): Promise<unknown>;
  rename(from: string, to: string): Promise<void>;
  saveRoot(root: string): Promise<void>;
}

/** Never merge two data trees. A failed config write restores the original folder. */
export async function moveReaderData(source: string, destination: string, io: ReaderDataMover): Promise<void> {
  const from = normalizeReaderDataFolder(source), to = normalizeReaderDataFolder(destination);
  if (from === to) return;
  const a = from.toLocaleLowerCase(), b = to.toLocaleLowerCase();
  if (a === b || a.startsWith(b + '/') || b.startsWith(a + '/')) throw new Error('目标不能是原文件夹的上级、下级或仅大小写不同的路径');
  if (!io.exists(from)) throw new Error('原数据文件夹不存在，请检查同步状态');
  if (io.exists(to)) throw new Error('目标文件夹已存在；为保护数据，不会自动合并或覆盖');
  for (const parent of folderAncestors(to).slice(0, -1)) if (!io.exists(parent)) await io.createFolder(parent);
  await io.rename(from, to);
  try { await io.saveRoot(to); }
  catch (error) {
    try { await io.rename(to, from); }
    catch { throw new Error(`配置保存失败，自动回移也未完成。数据仍在 ${to}，请勿重复移动。`); }
    throw error;
  }
}
