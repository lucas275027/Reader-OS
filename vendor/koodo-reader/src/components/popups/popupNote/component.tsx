import React from 'react';
import { ConfigService, HighlightUtil, KookitConfig } from '../../../assets/lib/kookit-extra-browser.min';
import DatabaseService from '../../../utils/storage/databaseService';
import { getIframeDoc } from '../../../utils/reader/docUtil';
import { postAnnotationUpsert, postAnnotationDelete } from '../../../utils/reader/readerCenterAnnotationBridge';
import { requestTagSuggestions, normalizeTagSuggestionResult } from '../../../utils/reader/readerCenterTagSuggestions';
import { createAnnotationCommands, loadAnnotationSource, AnnotationDraft } from '../../../reader-ui/adapters/annotationCommands';
import {normalizeAnnotationHighlight} from '../../../reader-ui/adapters/annotationHighlight';
import { captureSelectionSnapshot } from '../../../reader-ui/adapters/selectionSnapshot';
import { AnnotationEditor } from '../../../reader-ui/annotations/AnnotationEditor';
import { Dialog } from '../../../reader-ui/overlays/Dialog';
import { Message } from '../../../reader-ui/primitives/Controls';
import copy from 'copy-text-to-clipboard';
import { PopupNoteProps } from './interface';
const highlightUtil = new HighlightUtil(ConfigService);
interface Loaded {
  draft: AnnotationDraft;
  api: ReturnType<typeof createAnnotationCommands>;
  book: any;
  sourceMissing?: boolean;
}
export default function PopupNote(props: PopupNoteProps) {
  const [loaded, setLoaded] = React.useState<Loaded | null>(null),
    [error, setError] = React.useState('');
  const pending = React.useMemo(() => {
    const makeApi = (book: any) => createAnnotationCommands({
      bookKey: book.key,
      store: DatabaseService,
      rendition: props.isReading && props.currentBook.key === book.key ? (props.htmlBook?.rendition as any) : undefined,
      onClick: props.handleExistingHighlightClick,
      publishUpsert: note => postAnnotationUpsert(note, book),
      publishDelete: note => postAnnotationDelete(note, book)
    });
    const load = () => {
      if (props.noteKey) return loadAnnotationSource(props.noteKey, DatabaseService).then(async source => {
        const api = makeApi(source.book);
        return {
          api,
          book: source.book,
          sourceMissing: source.sourceMissing,
          draft: await api.load(props.noteKey)
        };
      });
      const book = props.currentBook;
      if (!props.htmlBook?.rendition || !book.key) return Promise.reject(new Error('阅读器尚未准备好，请重新选择原文'));
      const api = makeApi(book);
      // Snapshot begins synchronously before Dialog initial focus affects the live selection.
      return captureSelectionSnapshot({
        bookKey: book.key,
        chapter: props.chapter,
        chapterIndex: props.chapterDocIndex,
        docs: getIframeDoc(book.format, book.key),
        location: ConfigService.getObjectConfig(book.key, 'recordLocation', {}),
        color: highlightUtil.formatHighlightValue(props.highlight) || 'background-#FEF3CD',
        rawPdf: book.format === 'PDF' && !ConfigService.getAllListConfig('convertPDFBooks').includes(book.key),
        rendition: props.htmlBook.rendition
      }).then(draft => ({
        draft,
        book,
        api
      }));
    };
    try {
      return load();
    } catch (reason) {
      return Promise.reject(reason);
    }
  }, [props.currentBook.key, props.noteKey, props.htmlBook, props.isReading]);
  React.useEffect(() => {
    let active = true;
    setLoaded(null);
    setError('');
    pending.then(value => {
      if (active) setLoaded(value);
    }, reason => {
      if (active) setError(reason instanceof Error ? reason.message : '加载批注失败');
    });
    return () => {
      active = false;
    };
  }, [pending]);
  const close = () => {
    props.handleOpenMenu(false);
    props.handleMenuMode('');
    props.handleNoteKey('');
    props.handleShowPopupNote(false);
    if (props.isReading) for (const doc of getIframeDoc(props.currentBook.format, props.currentBook.key)) doc?.getSelection()?.removeAllRanges();
  };
  const complete = () => {
    props.handleFetchNotes();
    close();
  };
  if (!loaded) return <Dialog open label="批注" onClose={close}><Message error={!!error}>{error || '正在读取批注…'}</Message></Dialog>;
  const {
    draft,
    api,
    book
  } = loaded;
  const styleNames: Record<string, string> = {
    background: '背景高亮',
    underline: '下划线',
    color: '文字颜色',
    text: '文字颜色',
    wavy: '波浪线',
    handdrawn: '手绘线',
    wave: '波浪线'
  };
  return <AnnotationEditor key={`${draft.bookKey}:${draft.noteKey || 'new'}`} initialDraft={draft} sourceLabel={`${book.name} · ${draft.anchor.chapter}`} onSave={async value => {
    await api.saveAnnotation(value);
  }} onSaved={complete} onClose={close} onDelete={draft.noteKey ? () => api.deleteAnnotation(draft.noteKey!) : undefined} onCopy={async quote => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(quote);
    } else if (!copy(quote)) throw new Error('复制失败，请检查剪贴板权限');
  }} standardTags={ConfigService.getAllListConfig('noteTags') || []} onCreateTag={tag => ConfigService.setListConfig(tag, 'noteTags')} onRemoveStandardTag={tag => ConfigService.deleteListConfig(tag, 'noteTags')} onSuggest={async value => normalizeTagSuggestionResult(await requestTagSuggestions({
    bookTitle: book.name,
    chapter: value.anchor.chapter,
    quote: value.quote,
    note: value.body,
    context: (draft as any).selectionContext || value.quote.slice(0, 1000),
    existingTags: value.tags,
    vaultTags: ConfigService.getAllListConfig('noteTags') || []
  }), value.tags)} styles={KookitConfig.HighlightStyleTypes.map(item => ({
    value: item.value,
    label: styleNames[item.value] || props.t((item as any).label || (item as any).name || item.value)
  }))} colors={KookitConfig.HighlightPresetColors} parseColor={value => normalizeAnnotationHighlight(value,highlightUtil.getHighlightValue(value),KookitConfig.HighlightStyleTypes.map(item=>item.value),KookitConfig.HighlightPresetColors.background[0])} formatColor={value => highlightUtil.formatHighlightValue(value)} />;
}
