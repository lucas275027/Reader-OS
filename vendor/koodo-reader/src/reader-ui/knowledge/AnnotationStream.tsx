import React from 'react';
import type Note from '../../models/Note';
import type Book from '../../models/Book';
import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
import CreateCardPanel from '../../components/readerKnowledgeCenter/CreateCardPanel';
import { formatReadingPercentage } from '../../components/readerKnowledgeCenter/knowledgePresentation';
import { createKnowledgeCommands } from '../adapters/knowledgeCommands';
import { annotationDateLabel } from '../adapters/annotationPresentation';
import DatabaseService from '../../utils/storage/databaseService';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import BookUtil from '../../utils/file/bookUtil';
import { Button, Message } from '../primitives/Controls';
import { Menu } from '../overlays/Menu';
import { ReaderIcon } from '../primitives/ReaderIcon';
import css from './KnowledgeWorkspace.module.css';
export interface AnnotationStreamProps {
  cards: Note[];
  bookNamesMap: Record<string, string>;
  books: Book[];
  t: (text: string) => string;
  handleNoteKey: (key: string) => void;
  handleShowPopupNote: (value: boolean) => void;
  mode?: string;
}
const pageSize = 24;

export function AnnotationStream(p: AnnotationStreamProps) {
  const [knowledgeCards, setKnowledgeCards] = React.useState<KnowledgeCardSummary[]>([]),
    [cardSource, setCardSource] = React.useState<Note | null>(null),
    [openKey, setOpenKey] = React.useState<string | null>(null),
    [error, setError] = React.useState(''),
    [expandedBooks, setExpandedBooks] = React.useState(new Map<string, boolean>()),
    [bookLimits, setBookLimits] = React.useState(new Map<string, number>()),
    [retry, setRetry] = React.useState(0),
    [status, setStatus] = React.useState('');
  const detail = React.useRef<HTMLElement>(null);
  const back = React.useRef<HTMLDivElement>(null);
  const lastRow = React.useRef<HTMLButtonElement | null>(null);
  const groupId = React.useId();
  React.useEffect(() => {
    const abort = new AbortController();
    createKnowledgeCommands(abort.signal).list().then(cards => {
      if (!abort.signal.aborted) setKnowledgeCards(cards);
    }, reason => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : '知识卡状态暂不可用');
    });
    return () => abort.abort();
  }, [retry]);
  const jump = async (source: Note) => {
    setError('');
    try {
      const note = await DatabaseService.getRecord(source.key, 'notes');
      const book = note && (await DatabaseService.getRecord(note.bookKey, 'books'));
      if (!note || !book || !note.cfi) throw new Error('原始摘录或图书已不可用');
      let location: any;
      try {
        location = JSON.parse(note.cfi) || {};
      } catch {
        location = {
          cfi: note.cfi,
          chapterTitle: note.chapter
        };
      }
      if (location.fingerprint) {
        location.chapterDocIndex = String(location.page - 1);
        location.chapterHref = 'title' + (location.page - 1);
      }
      ConfigService.setObjectConfig(note.bookKey, location, 'recordLocation');
      BookUtil.redirectBook(book);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法回到原文');
    }
  };
  const copy = async (note: Note) => {
    setError('');
    setStatus('');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('当前环境无法访问剪贴板');
      await navigator.clipboard.writeText(`koodo-reader://open-note?noteKey=${note.key}`);
      setStatus(p.mode==='note'?'笔记链接已复制':'摘录链接已复制');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '复制失败');
    }
  };
  const isNote = p.mode === 'note';
  const itemType = isNote ? '笔记' : '摘录';
  const groups = new Map<string, Note[]>();
  for (const item of p.cards) {
    const entries = groups.get(item.bookKey);
    if (entries) entries.push(item);
    else groups.set(item.bookKey, [item]);
  }
  const openItem = p.cards.find(item => item.key === openKey);
  const active = openItem || p.cards[0];
  const bookName = (item: Note) => p.bookNamesMap[item.bookKey] ||
    p.books.find(book => book.key === item.bookKey)?.name || '来源图书不可用';
  const thought = (item: Note) => item.notes && item.notes !== 'annotation' ? item.notes : '';
  const showItem = (item: Note, row: HTMLButtonElement) => {
    lastRow.current = row;
    setOpenKey(item.key);
    setStatus('');
    setError('');
    window.requestAnimationFrame(() => {
      if (detail.current) detail.current.scrollTop = 0;
      if (back.current?.offsetParent) detail.current?.focus();
    });
  };
  const returnToList = () => {
    setOpenKey(null);
    window.requestAnimationFrame(() => lastRow.current?.focus());
  };
  const count = <div className={css.annotationCount} role="status">{p.cards.length} 条{itemType}</div>;
  if (!active) return <div className={css.annotationList}>
    <div className={css.annotationIndex}>
      {count}
      <p className={css.empty}>暂无符合条件的{itemType}。</p>
    </div>
  </div>;
  const canJump = !!active.cfi && p.books.some(book => book.key === active.bookKey);
  const alreadyMade = knowledgeCards.some(card => card.sourceAnnotationIds.includes(active.key));
  const activeThought = thought(active);
  const context = [active.chapter, formatReadingPercentage(active.percentage), annotationDateLabel(active)].filter(Boolean).join(' · ');

  return <div className={css.annotationList} data-detail-open={!!openItem}>
    <div className={css.annotationIndex}>
      {count}
      <ul aria-label={`${itemType}列表`}>
        {Array.from(groups, ([bookKey, items], index) => {
          const expanded = expandedBooks.get(bookKey) ?? index === 0;
          const containsSelection = bookKey === active.bookKey;
          const limit = bookLimits.get(bookKey) ?? pageSize;
          const name = bookName(items[0]);
          const entriesId = `${groupId}-${index}`;
          return <li className={css.annotationBookGroup} key={bookKey}>
            <button type="button" className={css.annotationBookToggle}
              title={name} aria-expanded={expanded} aria-controls={entriesId}
              data-contains-selection={containsSelection && !expanded}
              onClick={() => setExpandedBooks(old => new Map(old).set(bookKey, !expanded))}>
              <ReaderIcon name={expanded ? 'down' : 'next'}/>
              <span className={css.annotationBookName}>{name}</span>
              <span className={css.annotationBookCount} aria-label={`${items.length} 条${itemType}`}>{items.length}</span>
            </button>
            <div id={entriesId} hidden={!expanded}>
              {expanded && <>
                <ul className={css.annotationBookEntries} aria-label={name}>
                  {items.slice(0, limit).map(item => <li key={item.key}>
                    <button type="button" className={css.annotationRow}
                      aria-current={item.key === active.key ? 'true' : undefined}
                      onClick={event => showItem(item, event.currentTarget)}>
                      <span className={css.annotationRowPreview}>{(isNote ? thought(item) || item.text : item.text || thought(item)) || itemType}</span>
                      <span className={css.annotationRowDate}>{annotationDateLabel(item)}</span>
                      <ReaderIcon name="next"/>
                    </button>
                  </li>)}
                </ul>
                {limit < items.length && <Button className={css.annotationMore} size="sm" variant="ghost"
                  onClick={() => setBookLimits(old => new Map(old).set(bookKey, limit + pageSize))}>
                  加载更多（剩余 {items.length - limit}）
                </Button>}
              </>}
            </div>
          </li>;
        })}
      </ul>
    </div>
    <article className={css.annotationItem} ref={detail} tabIndex={-1} aria-label={`${itemType}详情`}>
      <div className={css.annotationDetail}>
        <div className={css.annotationBack} ref={back}>
          <Button size="sm" variant="ghost" tone="neutral" onClick={returnToList}>
            <ReaderIcon name="previous"/>返回{itemType}列表
          </Button>
        </div>
        <header className={css.annotationIdentity}>
          <div className={css.annotationSource}>
            <h2>{bookName(active)}</h2>
            {context && <p className={css.metadata}>{context}</p>}
          </div>
          <div className={css.annotationActions}>
            {canJump && <Button size="sm" variant="ghost" tone="neutral" onClick={() => void jump(active)}>
              回到原文<ReaderIcon name="next"/>
            </Button>}
            <Menu glass trigger={
              <Button size="sm" variant="ghost" tone="neutral" aria-label={`${itemType}更多操作`} title="更多操作">
                <ReaderIcon name="more"/>
              </Button>
            } actions={[
              {id:'edit', label:`编辑${itemType}`, onSelect:() => {p.handleNoteKey(active.key); p.handleShowPopupNote(true);}},
              {id:'card', label:'制成知识卡', onSelect:() => setCardSource(active)},
              {id:'copy', label:`复制${itemType}链接`, onSelect:() => void copy(active)},
            ]}/>
          </div>
        </header>
        {error && <Message error>{error}</Message>}
        {status && <Message>{status}</Message>}
        {isNote && activeThought && <p className={css.annotationThought}>{activeThought}</p>}
        {active.text && <blockquote className={isNote && activeThought ? css.annotationQuoteContext : css.annotationQuote}>{active.text}</blockquote>}
        {!isNote && activeThought && <p className={css.annotationThought}>{activeThought}</p>}
        {((active.tag || []).length > 0 || alreadyMade) && <footer className={css.tags}>
          {(active.tag || []).map(tag => <span className={css.tag} key={tag}>#{tag}</span>)}
          {alreadyMade && <span className={css.tag}>已制卡</span>}
        </footer>}
      </div>
    </article>
    {cardSource && <CreateCardPanel source={cardSource} bookName={bookName(cardSource)}
      relatedCards={knowledgeCards} onClose={() => setCardSource(null)} onSaved={() => setRetry(old => old + 1)}/>}
  </div>;
}
