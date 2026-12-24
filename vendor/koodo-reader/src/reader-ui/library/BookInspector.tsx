import React from 'react';
import { Image, Tabs } from '@flowstack-ui/brick';
import type Book from '../../models/Book';
import type Note from '../../models/Note';
import CoverUtil from '../../utils/file/coverUtil';
import ReaderBookActionMenu from '../../components/dialogs/readerBookActionMenu/component';
import { nativeReadingFraction } from '../../pages/manager/nativeLibraryModel';
import { Button } from '../primitives/Controls';
import { ReaderIcon } from '../primitives/ReaderIcon';
import css from './LibraryWorkspace.module.css';
export function BookCover({
  book, fit = "contain"
}: {
  book: Book;
  fit?: "contain" | "cover";
}) {
  const [src, setSrc] = React.useState(book.cover || '');
  React.useEffect(() => {
    let active = true,
      owned = '';
    setSrc(book.cover || '');
    CoverUtil.getCover(book).then(value => {
      if (value?.startsWith('blob:') && value !== book.cover) owned = value;
      if (active) setSrc(value || '');else if (owned) URL.revokeObjectURL(owned);
    }, () => {});
    return () => {
      active = false;
      if (owned) URL.revokeObjectURL(owned);
    };
  }, [book.key, book.cover]);
  return <Image.Root className={css.coverImage} src={src} fill fit={fit} position="center" radius="sm"><Image.Content alt="" loading="lazy" draggable={false} /><Image.Fallback className={css.coverFallback}><ReaderIcon name="book" /><strong>{book.name}</strong><span>{book.author || '未知作者'}</span></Image.Fallback></Image.Root>;
}
export function BookProgress({
  value,
  label
}: {
  value: unknown;
  label: string;
}) {
  const fraction = nativeReadingFraction(value);
  if (fraction === null) return null;
  const percent = fraction === 1 ? 100 : Math.min(99, Math.round(fraction * 100));
  return <div className={css.progress}><meter min={0} max={1} value={fraction} aria-label={label} aria-valuetext={`已读 ${percent}%`} /><span aria-hidden="true">{percent}%</span></div>;
}
export function BookInspector({
  book,
  notes,
  location,
  onRead,
  onOpenNotes
}: {
  book: Book;
  notes: Note[];
  location: any;
  onRead: (book: Book) => void;
  onOpenNotes: (book: Book) => void;
}) {
  const notesView = (limit: number) => <><div className={css.notesHeading}><h3>阅读摘录与笔记</h3>{notes.length > 0 && <Button variant="ghost" size="sm" onClick={() => onOpenNotes(book)}>查看全部</Button>}</div>{notes.length ? notes.slice(0, limit).map(note => <blockquote key={note.key} className={css.note}><p>{note.notes && note.notes !== 'annotation' ? note.notes : note.text}</p><footer>{note.chapter || '本书摘录'}</footer></blockquote>) : <p className={css.muted}>阅读时留下的摘录与想法，会保存在这里。</p>}</>;
  return <div className={css.inspectorContent}><div className={css.overview}><div className={css.inspectorCover}><BookCover book={book} /></div><div><h2>{book.name}</h2><p className={css.author}>{book.author || '未知作者'}</p><p className={css.muted}>{location.chapterTitle ? '上次读到' : '准备开始阅读'}</p>{location.chapterTitle && <p className={css.chapter}>{location.chapterTitle}</p>}<BookProgress value={location.percentage} label={`${book.name} 阅读进度`} /></div></div><div className={css.readActions}><Button fullWidth variant="solid" tone="accent" onClick={() => onRead(book)}>{location.chapterTitle || (nativeReadingFraction(location.percentage) || 0) > 0 ? '继续阅读' : '开始阅读'}</Button><ReaderBookActionMenu book={book}><Button aria-label="当前图书更多操作"><ReaderIcon name="more" /></Button></ReaderBookActionMenu></div><Tabs.Root defaultValue="details"><Tabs.List aria-label="图书信息"><Tabs.Trigger value="details">详情</Tabs.Trigger><Tabs.Trigger value="notes">笔记{notes.length ? ` · ${notes.length}` : ''}</Tabs.Trigger></Tabs.List><Tabs.Content value="details" inset="none"><p className={css.description}>{book.description ? book.description.replace(/<[^>]*>/g, '') : '这本书还没有简介。'}</p>{!!book.tags?.length&&<div className={css.inspectorTags} aria-label="图书跨领域标签">{book.tags.map(tag=><span key={tag}>#{tag}</span>)}</div>}<dl className={css.facts}><div><dt>主分类</dt><dd>{book.primaryCategory||"未分类"}</dd></div><div><dt>作者</dt><dd>{book.author || '未知作者'}</dd></div>{book.publisher && <div><dt>出版社</dt><dd>{book.publisher}</dd></div>}<div><dt>格式</dt><dd>{book.format}</dd></div>{book.page > 0 && <div><dt>页数</dt><dd>{book.page}</dd></div>}</dl>{notesView(2)}</Tabs.Content><Tabs.Content value="notes" inset="none">{notesView(50)}</Tabs.Content></Tabs.Root></div>;
}
