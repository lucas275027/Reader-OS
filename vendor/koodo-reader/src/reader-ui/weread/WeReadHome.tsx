import React from 'react';
import {Message} from '../primitives/Controls';
import {ReaderIcon} from '../primitives/ReaderIcon';
import {requestWeRead, WeReadBook, WeReadStatus} from './weReadBridge';
import css from '../library/LibraryWorkspace.module.css';

export function WeReadHome() {
  const [books, setBooks] = React.useState<WeReadBook[]>([]);
  const [opening, setOpening] = React.useState('');
  const [error, setError] = React.useState('');
  const lifetime = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    requestWeRead({action: 'status'}, controller.signal).then((status: WeReadStatus) => {
      if (controller.signal.aborted || !status.enabled || !status.configured) return;
      setBooks(status.cache.books.filter(book => (book.lastReadAt ?? 0) > 0 && (book.progress ?? 0) < 100)
        .sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0)).slice(0, 4));
    }, () => {});
    return () => controller.abort();
  }, []);

  const open = async (book: WeReadBook) => {
    const signal = lifetime.current?.signal;
    setOpening(book.bookId);
    setError('');
    try {
      await requestWeRead({action: 'openBookBrowser', bookId: book.bookId}, signal);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : '打开微信读书失败');
    } finally {
      if (!signal?.aborted) setOpening('');
    }
  };

  if (!books.length) return null;
  return <section aria-label="微信读书续读" className={css.homeSection}>
    <h2>微信读书续读</h2>
    <div className={css.continueGrid}>{books.map(book =>
      <button type="button" key={book.key} className={css.resume} disabled={!!opening}
        aria-label={`在浏览器继续阅读：${book.title}`} onClick={() => void open(book)}>
        <ReaderIcon name="book" />
        <span className={css.resumeText}>
          <span className={css.resumeTitle}>{book.title}</span>
          <span className={css.resumeMeta}>{[book.author, typeof book.progress === 'number' ? `${Math.round(book.progress)}%` : ''].filter(Boolean).join(' · ')}</span>
        </span>
        <ReaderIcon name="external" />
      </button>
    )}</div>
    {error && <Message error>{error}</Message>}
  </section>;
}
