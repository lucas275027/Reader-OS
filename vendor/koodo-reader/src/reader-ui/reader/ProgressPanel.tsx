import React from 'react';
import { Slider } from '@flowstack-ui/brick';
import { Button, Field, Input, Message } from '../primitives/Controls';
import type { ReaderLocationTarget } from '../adapters/readerEngine';
import css from './ReaderChrome.module.css';
export interface ReadingProgressProps {
  percentage: number;
  chapter: number;
  chapterCount: number;
  currentPage: number;
  totalPage: number;
  pageReady: boolean;
  onNavigate: (target: ReaderLocationTarget) => Promise<unknown>;
}
function JumpForm({
  label,
  kind,
  current,
  max,
  onNavigate
}: {
  label: string;
  kind: 'page' | 'chapter';
  current: number;
  max: number;
  onNavigate: ReadingProgressProps['onNavigate'];
}) {
  const [target, setTarget] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const active = React.useRef(true),
    formRef = React.useRef<HTMLFormElement>(null),
    inFlight = React.useRef(false);
  React.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return <form ref={formRef} className={css.jump} onSubmit={async event => {
    event.preventDefault();
    if (inFlight.current) return;
    const value = Number(target.trim());
    if (!target.trim() || !Number.isInteger(value) || value < 1 || value > max) {
      setError(`${label}应在 1–${max} 之间`);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await onNavigate({
        kind,
        value
      });
      if (active.current) setTarget('');
    } catch (reason) {
      if (active.current) setError(reason instanceof Error ? reason.message : '定位失败，请重试');
    } finally {
      inFlight.current = false;
      if (active.current) {
        setBusy(false);
        if (document.activeElement === document.body) formRef.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus();
      }
    }
  }}><Field label={label}><Input aria-label={`跳转到${label}`} type="text" inputMode="numeric" placeholder={String(current)} value={target} disabled={busy} onChange={event => setTarget(event.target.value)} /></Field><span className={css.muted}>/ {max}</span><Button type="submit" disabled={!max} aria-disabled={busy} aria-busy={busy}>{busy ? '定位中…' : '跳转'}</Button>{error && <div className={css.fullRow}><Message error>{error}</Message></div>}</form>;
}
export function ProgressPanel(props: ReadingProgressProps) {
  const [draft, setDraft] = React.useState(props.percentage),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const active = React.useRef(true);
  React.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  React.useEffect(() => {
    setDraft(props.percentage);
  }, [props.percentage]);
  return <div className={css.progressContent}><div className={css.progressSummary}><strong>{Math.round(props.percentage)}%</strong><span className={css.muted}>{props.pageReady ? `第 ${props.currentPage} / ${props.totalPage} 页` : `第 ${props.chapter} / ${props.chapterCount} 章`}</span></div><Field label="阅读进度"><Slider.Root aria-label="阅读进度" value={[draft]} min={0} max={100} step={1} readOnly={busy} onValueChange={values => setDraft(Array.isArray(values)?values[0]:values)} onValueCommit={async values => {
        setBusy(true);
        setError('');
        try {
          await props.onNavigate({
            kind: 'percentage',
            value: Array.isArray(values)?values[0]:values
          });
        } catch (reason) {
          if (active.current) {
            setError(reason instanceof Error ? reason.message : '定位失败，请重试');
            setDraft(props.percentage);
          }
        } finally {
          if (active.current) setBusy(false);
        }
      }}><Slider.Track><Slider.Range /><Slider.Thumb index={0}/></Slider.Track></Slider.Root></Field>{error && <Message error>{error}</Message>}{props.pageReady ? <JumpForm label="页码" kind="page" current={props.currentPage} max={props.totalPage} onNavigate={props.onNavigate} /> : <Message>页码计算中，可先按章节或进度定位。</Message>}{props.chapterCount > 0 && <JumpForm label="章节" kind="chapter" current={props.chapter} max={props.chapterCount} onNavigate={props.onNavigate} />}</div>;
}
