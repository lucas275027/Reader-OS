import { jumpToReaderPage } from '../../utils/reader/bookPageProgress';
export type ReaderLocationTarget = {
  kind: 'page' | 'chapter' | 'percentage';
  value: number;
};
/** UI boundary only: all document navigation remains in the current rendition. */
export function createReaderEngine({
  rendition,
  nativePages,
  chapterCount,
  save
}: {
  rendition: any;
  nativePages: boolean;
  chapterCount: number;
  save: (position: any) => void;
}) {
  let busy = false;
  const run = async (command: () => unknown) => {
    if (busy) throw new Error('正在定位，请稍候');
    if (!rendition) throw new Error('正文尚未准备好');
    busy = true;
    try {
      await command();
      save(rendition.getPosition());
    } finally {
      busy = false;
    }
  };
  return {
    getLocation: () => rendition?.getPosition?.(),
    next: () => run(() => rendition.next()),
    previous: () => run(() => rendition.prev()),
    navigate: ({
      kind,
      value
    }: ReaderLocationTarget) => run(() => {
      if (!Number.isFinite(value)) throw new Error('请输入有效位置');
      if (kind === 'percentage') {
        if (value < 0 || value > 100) throw new Error('阅读进度应在 0–100 之间');
        return rendition.goToPercentage(value / 100);
      }
      if (!Number.isInteger(value) || value < 1) throw new Error('页码与章节必须是正整数');
      if (kind === 'chapter') {
        if (value > chapterCount) throw new Error(`章节应在 1–${chapterCount} 之间`);
        return rendition.goToChapterIndex(value - 1);
      }
      return jumpToReaderPage(rendition, value, nativePages);
    })
  };
}
/** Current Kookit exposes callbacks.base; never clear callbacks owned by another consumer. */
export function subscribeRendition(rendition: any, names: string[], callback: (...args: any[]) => void) {
  let closed = false;
  names.forEach(name => rendition.on(name, callback));
  return () => {
    if (closed) return;
    closed = true;
    names.forEach(name => {
      const callbacks = rendition.callbacks?.base?.[name];
      if (!Array.isArray(callbacks)) return;
      const index = callbacks.indexOf(callback);
      if (index >= 0) callbacks.splice(index, 1);
    });
  };
}
