export type ImportProgress = (stage: string, notice?: boolean) => void;

// Only wrap pre-write work: a late parser result must never start persisting a book.
export async function runImportStage<T>(file: File & {readerCenterImportProgress?: ImportProgress}, stage: string, work: () => Promise<T>): Promise<T> {
  file.readerCenterImportProgress?.(stage);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${stage}超时，请重试或检查图书文件。原有书籍和笔记未被修改。`)), 90000);
      })
    ]);
  } finally { if (timer) clearTimeout(timer); }
}
