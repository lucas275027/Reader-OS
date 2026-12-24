import React from 'react';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import type { ProgressPanelProps } from '../../containers/panels/progressPanel/interface';
import { getReaderPageProgress } from '../../utils/reader/bookPageProgress';
import { createReaderEngine, ReaderLocationTarget, subscribeRendition } from '../adapters/readerEngine';
import { Button, Message } from '../primitives/Controls';
import { ProgressPanel } from './ProgressPanel';
export function ProgressWorkspace(props: ProgressPanelProps) {
  const rendition = props.htmlBook?.key === props.currentBook.key ? props.htmlBook.rendition : null;
  const chapterCount = props.htmlBook?.flattenChapters?.length || 0;
  const nativePages = props.currentBook.format === 'PDF' && !ConfigService.getAllListConfig('convertPDFBooks').includes(props.currentBook.key) || props.currentBook.format.startsWith('CB');
  const [snapshot, setSnapshot] = React.useState({
      percentage: 0,
      chapter: 0,
      currentPage: 0,
      totalPage: 0,
      pageReady: false
    }),
    [error, setError] = React.useState(''),
    [revision, retry] = React.useReducer(n => n + 1, 0);
  const active = React.useRef(false),
    refreshRef = React.useRef<() => Promise<void>>(async () => {});
  const propsRef = React.useRef(props);
  propsRef.current = props;
  const engine = React.useMemo(() => createReaderEngine({
    rendition,
    nativePages,
    chapterCount,
    save: position => {
      if (!active.current || propsRef.current.currentBook.key !== props.currentBook.key || propsRef.current.htmlBook?.rendition !== rendition) return;
      ConfigService.setObjectConfig(props.currentBook.key, position, 'recordLocation');
      propsRef.current.handleCurrentChapter(position.chapterTitle || '');
      propsRef.current.handleFetchPercentage(propsRef.current.currentBook);
    }
  }), [rendition, nativePages, chapterCount, props.currentBook.key]);
  React.useEffect(() => {
    active.current = true;
    let disposed = false,
      sequence = 0;
    if (!rendition) return () => {
      active.current = false;
    };
    const refresh = async () => {
      const request = ++sequence;
      try {
        const position = rendition.getPosition() || {},
          pages = await getReaderPageProgress(rendition, nativePages);
        if (disposed || request !== sequence) return;
        const numeric = Number(position.percentage ?? propsRef.current.percentage ?? 0);
        const chapter = propsRef.current.htmlBook.flattenChapters.findIndex(item => item.href === position.chapterHref) + 1;
        setSnapshot({
          percentage: Number.isFinite(numeric) ? Math.max(0, Math.min(100, numeric <= 1 ? numeric * 100 : numeric)) : 0,
          chapter,
          currentPage: pages?.isReady ? pages.currentPage : 0,
          totalPage: pages?.isReady ? pages.totalPage : 0,
          pageReady: !!pages?.isReady
        });
        setError('');
      } catch (reason) {
        if (!disposed && request === sequence) setError(reason instanceof Error ? reason.message : '无法读取进度，请重试');
      }
    };
    refreshRef.current = refresh;
    const changed = () => {
      if (disposed) return;
      const position = rendition.getPosition();
      ConfigService.setObjectConfig(props.currentBook.key, position, 'recordLocation');
      propsRef.current.handleCurrentChapter(position.chapterTitle || '');
      propsRef.current.handleFetchPercentage(propsRef.current.currentBook);
      void refresh();
    };
    const unsubscribe = subscribeRendition(rendition, ['rendered', 'book-pagination-changed'], () => {
      void refresh();
    });
    const unsubscribePage = subscribeRendition(rendition, ['page-changed'], changed);
    void refresh();
    return () => {
      disposed = true;
      active.current = false;
      sequence++;
      unsubscribe();
      unsubscribePage();
    };
  }, [rendition, nativePages, props.currentBook.key, revision]);
  const navigate = async (target: ReaderLocationTarget) => {
    await engine.navigate(target);
    await refreshRef.current();
  };
  if (!rendition) return <Message>正在准备阅读进度…</Message>;
  return <>{error && <><Message error>{error}</Message><Button onClick={retry}>重新读取进度</Button></>}<ProgressPanel key={props.currentBook.key} {...snapshot} chapterCount={chapterCount} onNavigate={navigate} /></>;
}
