import {restoreSyncedBook as restoreBook} from '../../utils/reader/readerStateSync';
import React from 'react';
import Book from '../../models/Book';
import DatabaseService from '../../utils/storage/databaseService';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { Button, Input, Message } from '../primitives/Controls';
import { BookCover } from './BookInspector';
import { BookRemovalPanel } from './BookRemovalPanel';
import { RemovalPlan } from '../adapters/removalCommands';
import css from './TrashWorkspace.module.css';
export function TrashWorkspace({
  deletedBooks,
  onRefresh
}: {
  deletedBooks: Book[];
  onRefresh: () => void;
}) {
  const [books, setBooks] = React.useState<Book[]>([]),
    [loading, setLoading] = React.useState(true),
    [error, setError] = React.useState(''),
    [query, setQuery] = React.useState(''),
    [selected, setSelected] = React.useState<string[]>([]),
    [plan, setPlan] = React.useState<RemovalPlan | null>(null),
    [revision, refresh] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all(deletedBooks.map(b => DatabaseService.getRecord(b.key, 'books'))).then(rows => {
      if (active) {
        const full = rows.filter(Boolean);
        setBooks(full);
        setSelected(keys => keys.filter(k => full.some(b => b.key === k)));
        setLoading(false);
      }
    }, reason => {
      if (active) {
        setError(reason instanceof Error ? reason.message : '回收站加载失败');
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [deletedBooks, revision]);
  const reload = () => {
    onRefresh();
    refresh(r => r + 1);
  };
  const restore = async (keys: string[]) => {
    try {
      for(const key of keys)await restoreBook(key);
      setSelected([]);
      reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '恢复失败');
      reload();
    }
  };
  const visible = books.filter(b => `${b.name} ${b.author}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <section className={css.workspace} aria-label="回收站"><header className={css.heading}><div><h1>回收站</h1><p>{books.length} 本图书 · 恢复后保留原有阅读记录</p></div><div className={css.actions}><Button disabled={!books.length || loading} onClick={() => restore(books.map(b => b.key))}>全部恢复</Button><Button disabled={!books.length || loading} tone="danger" onClick={() => setPlan({
          kind: 'purge',
          keys: books.map(b => b.key)
        })}>清空回收站</Button></div></header><div className={css.toolbar}><Input type="search" aria-label="搜索回收站" placeholder="搜索书名或作者" value={query} onChange={e => setQuery(e.currentTarget.value)} />{selected.length > 0 && <><span>已选 {selected.length} 本</span><Button onClick={() => restore(selected)}>恢复所选</Button><Button tone="danger" onClick={() => setPlan({
          kind: 'purge',
          keys: selected
        })}>永久删除所选</Button><Button onClick={() => setSelected([])}>取消选择</Button></>}</div><div className={css.scroll}>{error && <Message error>{error}<Button onClick={reload}>重试</Button></Message>}{loading ? <Message>正在加载回收站…</Message> : !books.length ? <div className={css.empty}><h2>回收站是空的</h2><p>从书库移除的图书会暂存在这里。</p></div> : !visible.length ? <Message>没有符合搜索条件的图书。</Message> : <ul className={css.list}>{visible.map(book => <li key={book.key} className={css.item}><Button aria-label={`选择图书：${book.name}`} aria-pressed={selected.includes(book.key)} onClick={() => setSelected(keys => keys.includes(book.key) ? keys.filter(k => k !== book.key) : [...keys, book.key])}>{selected.includes(book.key) ? '已选' : '选择'}</Button><div className={css.cover}><BookCover book={book} /></div><div className={css.copy}><h2>{book.name}</h2><p>{book.author || '未知作者'} · {book.format}</p></div><div className={css.actions}><Button onClick={() => restore([book.key])}>恢复图书</Button><Button tone="danger" onClick={() => setPlan({
              kind: 'purge',
              keys: [book.key]
            })}>永久删除</Button></div></li>)}</ul>}</div>{plan && <BookRemovalPanel plan={plan} onClose={() => setPlan(null)} onChanged={reload} />}</section>;
}
