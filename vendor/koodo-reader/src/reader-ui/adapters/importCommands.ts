import {persistVaultOriginal} from '../../utils/reader/vaultOriginalBridge';
import type {ImportProgress} from './importStage';
export class ImportBatchError extends Error {
  constructor(message: string, public completed: File[]) {
    super(message);
    this.name = 'ImportBatchError';
  }
}
export async function importFileBatch(files: File[], importOne: (file: File) => Promise<unknown>) {
  const completed: File[] = [];
  for (const file of files) {
    try {
      await importOne(file);
      completed.push(file);
    } catch (reason) {
      throw new ImportBatchError(`${file.name}：${reason instanceof Error ? reason.message : '导入失败'}`, completed);
    }
  }
  return completed;
}
export async function importUiFile(file: File, services: {
  formats: string[];
  onProgress?: ImportProgress;
  run: (file: File) => Promise<unknown>;
  hash: (file: File) => Promise<string>;
  find: (hash: string) => Promise<unknown>;
  onImported?: (hash: string) => unknown;
}) {
  if (!services.formats.some(extension => file.name.toLowerCase().endsWith(extension))) throw new Error('不支持此文件格式：' + file.name);
  Object.defineProperty(file, 'readerCenterImportSource', {
    value: 'ui-task',
    configurable: true
  });
  Object.defineProperty(file, 'readerCenterImportProgress', {value: services.onProgress, configurable: true});
  services.onProgress?.('正在保存原书…');
  await persistVaultOriginal(file);
  await services.run(file);
  const hash = await services.hash(file);
  if (!(await services.find(hash))) throw new Error('图书尚未成功入库，请重试：' + file.name);
  // Only an explicit successful user import reverses a previous exclusion.
  await services.onImported?.(hash);
}
