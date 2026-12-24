import React from 'react';
import { createPortal } from 'react-dom';
import type { NoteListProps } from '../../containers/lists/noteList/interface';
import type Note from '../../models/Note';
import type Book from '../../models/Book';
import DatabaseService from '../../utils/storage/databaseService';
import { KnowledgeSearchContext } from '../../components/readerKnowledgeCenter/KnowledgeSearchContext';
import { matchesKnowledgeSearch } from '../../components/readerKnowledgeCenter/knowledgePresentation';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { Button, Message } from '../primitives/Controls';
import { Popover } from '../overlays/Popover';
import { ReaderIcon } from '../primitives/ReaderIcon';
import { AnnotationToolbarTarget } from './KnowledgeWorkspace';
import { AnnotationStream } from './AnnotationStream';
import css from './KnowledgeWorkspace.module.css';
export function AnnotationWorkspace(p: NoteListProps) {
  const toolbarTarget = React.useContext(AnnotationToolbarTarget);
  const search = React.useContext(KnowledgeSearchContext),
    [book, setBook] = React.useState('all'),
    [tags, setTags] = React.useState<string[]>([]),
    [sorting, setSorting] = React.useState(false),
    [sortError, setSortError] = React.useState('');
  React.useEffect(() => {
    const refresh=()=>p.handleFetchNotes();refresh();
    window.addEventListener('reader-center:inventory-updated',refresh);
    window.addEventListener('reader-center:annotations-updated',refresh);
    return () => {
      window.removeEventListener('reader-center:inventory-updated',refresh);
      window.removeEventListener('reader-center:annotations-updated',refresh);
    };
  }, []);
  React.useEffect(() => {
    setBook('all');
    setTags([]);
  }, [p.tabMode]);
  const [books, setBooks] = React.useState<Book[]>(p.books || []),
    [loadingBooks, setLoadingBooks] = React.useState(true),
    [bookError, setBookError] = React.useState(''),
    [retry, setRetry] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    setLoadingBooks(true);
    setBookError('');
    DatabaseService.getAllRecords('books').then(records => {
      if (active) setBooks(records || []);
    }, reason => {
      if (active) setBookError(reason instanceof Error ? reason.message : '图书信息读取失败');
    }).finally(() => {
      if (active) setLoadingBooks(false);
    });
    return () => {
      active = false;
    };
  }, [p.books, retry]);
  const names = React.useMemo(() => Object.fromEntries(books.map(b => [b.key, b.name])), [books]);
  const records = p.tabMode === 'note' ? p.notes : p.highlights;
  const availableTags = (Array.from(new Set([...ConfigService.getAllListConfig('noteTags'), ...records.flatMap(n => n.tag || [])])) as string[]);
  const bookOptions = Array.from(new Set(records.map(note => note.bookKey))).map(key => ({
    value: key,
    label: names[key] || '来源图书不可用'
  }));
  const globalSearch = p.isSearch ? new Set((p.searchResults as unknown[]).map(item => typeof item === 'object' && item ? (item as any).key : item)) : null;
  const cards = records.filter((note, index) => (book === 'all' || note.bookKey === book) && tags.every(tag => (note.tag || []).includes(tag)) && matchesKnowledgeSearch(search, note, names[note.bookKey]) && (!globalSearch || globalSearch.has(note.key) || globalSearch.has(index)));
  const filterCount = tags.length + Number(book !== 'all');
  const sort = p.noteSortCode?.sort === 2 ? 2 : 1;
  const order = p.noteSortCode?.order === 1 ? 1 : 2;
  const updateSort = async (next: { sort: number; order: number }) => {
    setSorting(true);
    setSortError('');
    try {
      ConfigService.setReaderConfig('noteSortCode', JSON.stringify(next));
      p.handleNoteSortCode?.(next);
      await p.handleFetchNotes();
    } catch (reason) {
      setSortError(reason instanceof Error ? reason.message : '排序失败，请重试');
    } finally {
      setSorting(false);
    }
  };
  const toolbar = <div className={css.annotationToolbar} role="group" aria-label="摘录与笔记工具">
    <Popover label="筛选与排序" trigger={
      <Button className={css.annotationFilter} size="sm" variant="ghost" tone="neutral" data-filtered={filterCount > 0}>
        <ReaderIcon name="filter"/>筛选与排序{filterCount > 0 && <span className={css.filterCount}>{filterCount}</span>}
      </Button>
    }>
      <div className={css.annotationFilterPanel}>
        <label className={css.annotationBookField}>
          来源图书
          <select value={book} onChange={event => setBook(event.currentTarget.value)}>
            <option value="all">全部图书</option>
            {bookOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <div className={css.annotationTagField} role="group" aria-label="筛选标签">
          <span>标签</span>
          <div className={css.tagFilter}>
            {availableTags.length ? availableTags.map(tag => (
              <Button key={tag} size="sm" variant="ghost" tone="neutral" aria-pressed={tags.includes(tag)}
                onClick={() => setTags(old => old.includes(tag) ? old.filter(t => t !== tag) : [...old, tag])}>#{tag}</Button>
            )) : <p className={css.metadata}>暂无标签</p>}
          </div>
        </div>
        {filterCount > 0 && <Button size="sm" variant="ghost" tone="neutral"
          onClick={() => { setBook('all'); setTags([]); }}>清除筛选</Button>}
        {p.handleNoteSortCode && <div className={css.annotationSortFields} role="group" aria-label="排序">
          <label className={css.annotationBookField}>
            排序依据
            <select value={sort} disabled={sorting} onChange={event => void updateSort({ sort: Number(event.currentTarget.value), order })}>
              <option value={1}>创建时间</option>
              <option value={2}>阅读进度</option>
            </select>
          </label>
          <label className={css.annotationBookField}>
            排序方向
            <select value={order} disabled={sorting} onChange={event => void updateSort({ sort, order: Number(event.currentTarget.value) })}>
              <option value={2}>降序</option>
              <option value={1}>升序</option>
            </select>
          </label>
        </div>}
        {sortError && <Message error>{sortError}</Message>}
      </div>
    </Popover>
  </div>;
  return <div className={`${css.content} ${css.annotationContent}`}>
    {toolbarTarget ? createPortal(toolbar, toolbarTarget) : toolbar}
    {bookError&&<><Message error>{bookError}</Message><Button onClick={() => setRetry(old => old+1)}>重试读取图书</Button></>}
    {loadingBooks ? <Message>正在读取来源图书信息…</Message> : <AnnotationStream
      cards={cards as Note[]} bookNamesMap={names} books={books} t={p.t}
      handleNoteKey={p.handleNoteKey} handleShowPopupNote={p.handleShowPopupNote} mode={p.tabMode}/>}
  </div>;
}
