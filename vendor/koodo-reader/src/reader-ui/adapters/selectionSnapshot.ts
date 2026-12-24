import type { AnnotationDraft } from './annotationCommands';
interface Options {
  bookKey: string;
  chapter: string;
  chapterIndex: number;
  docs: (Pick<Document, 'getSelection'> | null)[];
  location: Record<string, any>;
  color: string;
  rawPdf: boolean;
  rendition: {
    getHightlightCoords: (index: number) => any;
    getPositionByChapter?: (index: number) => any;
  };
}
export function captureSelectionSnapshot(options: Options): Promise<AnnotationDraft & {
  selectionContext: string;
}> {
  const {
    bookKey,
    chapter,
    chapterIndex,
    docs,
    color,
    rendition,
    rawPdf
  } = options;
  let quote = '',
    selectionContext = '';
  for (const doc of docs) {
    const selection = doc?.getSelection();
    if (selection?.toString()) {
      quote = selection.toString().replace(/\s\s/g, '').replace(/[\r\n\t\f]/g, '');
      selectionContext = selection.anchorNode?.parentElement?.textContent?.slice(0, 1000) || '';
      break;
    }
  }
  if (!quote) return Promise.reject(new Error('请先选择需要批注的原文'));
  const percentage = String(options.location.percentage || '0');
  const cfi = JSON.stringify(rawPdf ? rendition.getPositionByChapter?.(chapterIndex) : options.location);
  // Begin range capture synchronously; awaiting modal mounting would lose the live selection.
  const pendingRange = rendition.getHightlightCoords(chapterIndex);
  return Promise.resolve(pendingRange).then(range => ({
    bookKey,
    quote,
    body: '',
    tags: [],
    color,
    selectionContext,
    anchor: {
      chapter,
      chapterIndex,
      cfi,
      range: JSON.stringify(range),
      percentage
    }
  }));
}
