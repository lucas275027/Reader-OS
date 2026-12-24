import React from 'react';
import { Button, Message } from '../primitives/Controls';
import { ReaderIcon } from '../primitives/ReaderIcon';
import css from './ReaderChrome.module.css';
export function BookmarkControl({
  checked,
  busy,
  disabled,
  onClick,
  error
}: {
  checked: boolean;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
  error?: string;
}) {
  const label = checked ? '取消书签' : '添加书签';
  return <div className={css.bookmarkControl}><Button variant="ghost" aria-label={label} title={label} aria-pressed={checked} disabled={busy || disabled} onClick={onClick}><svg width="20" height="24" viewBox="0 0 22 28" aria-hidden="true"><path d="M4 2h14v23l-7-5-7 5Z" fill={checked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg></Button>{error && <div className={css.bookmarkError}><Message error>{error}</Message></div>}</div>;
}
export function FullscreenControl({
  active,
  compact = false,
  onClick,
  error
}: {
  active: boolean;
  compact?: boolean;
  onClick: () => void;
  error?: string;
}) {
  const label = active ? '退出全屏' : '全屏';
  return <><Button variant={compact?"ghost":"outline"} title={label} aria-label={label} aria-pressed={active} onClick={onClick}><ReaderIcon name="fullscreen" />{!compact && label}</Button>{error && <Message error>{error}</Message>}</>;
}
export function ReadingStatistics({
  currentSeconds,
  remainingSeconds
}: {
  currentSeconds: number;
  remainingSeconds: number;
}) {
  const remaining = Math.ceil(remainingSeconds / 60);
  return <dl aria-label="阅读统计" className={css.statistics}><div><dt>本次阅读</dt><dd>{Math.max(0, Math.floor(currentSeconds / 60))}<small> 分钟</small></dd></div><div><dt>预计剩余</dt><dd>{remaining > 0 ? remaining : '—'}{remaining > 0 && <small> 分钟</small>}</dd></div></dl>;
}
