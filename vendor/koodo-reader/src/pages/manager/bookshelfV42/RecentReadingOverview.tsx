import React, { useEffect, useState } from "react";
import type Book from "../../../models/Book";

export interface RecentReadingItem {
  book: Book;
  cover: string;
  progress: number | null;
  chapter: string;
}

export interface RecentReadingOverviewProps {
  items: RecentReadingItem[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onOpen: (book: Book) => void;
}

function Cover({ item }: { item: RecentReadingItem }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.cover]);
  return item.cover && !failed ? <img className="ros-reading-cover" src={item.cover} alt="" onError={() => setFailed(true)} /> :
    <span className="ros-reading-cover ros-reading-cover--empty" aria-hidden="true">{item.book.name}</span>;
}

function Progress({ value }: { value: number | null }) {
  return value === null ? <span className="ros-reading-progress-label">进度暂不可用</span> :
    <div className="ros-reading-progress"><progress value={value} max={100} aria-label={`阅读进度 ${value}%`} /><span>{value}%</span></div>;
}

export default function RecentReadingOverview({ items, loading, error, onRetry, onOpen }: RecentReadingOverviewProps) {
  const [current, ...recent] = items;
  return <section className="ros-reading-overview" aria-label="阅读概览" aria-busy={loading || undefined}>
    <div className="ros-reading-current">
      <h2>继续阅读</h2>
      {error ? <div className="ros-reading-empty" role="alert"><p>{error}</p><button type="button" className="ros-button ros-button--neutral ros-button--md" onClick={onRetry}>重试</button></div> : loading && !current ?
        <div className="ros-reading-empty" role="status">正在读取阅读记录…</div> : current ?
        <article className="ros-reading-main-card">
          <Cover item={current} />
          <div className="ros-reading-main-copy">
            <h3 title={current.book.name}>{current.book.name}</h3>
            {current.book.author && <p className="ros-reading-author">{current.book.author}</p>}
            {current.chapter && <p className="ros-reading-chapter">{current.chapter}</p>}
            <Progress value={current.progress} />
            <button type="button" className="ros-button ros-button--primary ros-button--md" onClick={() => onOpen(current.book)}>继续阅读</button>
          </div>
        </article> : <div className="ros-reading-empty"><p>还没有阅读记录</p><span>从下方打开一本书，阅读进度会保存在这里。</span></div>}
    </div>
    {!!recent.length && !error && <div className="ros-reading-recent"><h2>最近阅读</h2><div className="ros-reading-recent-grid">
      {recent.map(item => <button type="button" className="ros-reading-recent-book" key={item.book.key} onClick={() => onOpen(item.book)} title={`继续阅读：${item.book.name}`} aria-label={`继续阅读：${item.book.name}`}>
        <Cover item={item} /><strong>{item.book.name}</strong><Progress value={item.progress} />
      </button>)}
    </div></div>}
  </section>;
}
