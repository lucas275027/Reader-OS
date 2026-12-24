import React from 'react';
import { NumberInput, Slider } from '@flowstack-ui/brick';
import { Button, Field, Message } from '../primitives/Controls';
import css from './AppearancePanel.module.css';
export function NumericPreference({
  label,
  value,
  min,
  max,
  step,
  compact = false,
  onCommit
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  compact?: boolean;
  onCommit: (value: number) => void | Promise<unknown>;
}) {
  const [draft, setDraft] = React.useState<number | null>(value),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const mounted = React.useRef(true),
    inFlight = React.useRef(false);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  React.useEffect(() => {
    setDraft(value);
  }, [value]);
  const commit = async (next: number | null) => {
    if (inFlight.current) return;
    if (next === null || !Number.isFinite(next)) {
      setError('请输入有效数值');
      return;
    }
    const normalized = Math.round(Math.min(max, Math.max(min, next)) * 1000) / 1000;
    const origin = (document.activeElement as HTMLElement | null);
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await onCommit(normalized);
      if (mounted.current) setDraft(normalized);
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : '设置保存失败，请重试');
    } finally {
      inFlight.current = false;
      if (mounted.current) {
        setBusy(false);
        if (document.activeElement === document.body && origin?.isConnected) origin.focus();
      }
    }
  };
  return <div className={css.numeric}><div className={css.numericHeading}><span>{label}</span><output>{draft ?? '—'}</output></div><Slider.Root aria-label={label} value={[draft ?? value]} min={min} max={max} step={step} readOnly={busy} onValueChange={values => setDraft(Array.isArray(values)?values[0]:values)} onValueCommit={values => {
      void commit(Array.isArray(values)?values[0]:values);
    }}><Slider.Track><Slider.Range /><Slider.Thumb index={0}/></Slider.Track></Slider.Root>{!compact && <details className={css.precision}><summary>精确调整</summary><form className={css.exact} onSubmit={event => {
      event.preventDefault();
      void commit(draft);
    }}><Field label={`${label}精确值`}><NumberInput.Root value={draft} min={min} max={max} step={step} clampOnBlur readOnly={busy} onValueChange={setDraft}><NumberInput.Input /><NumberInput.Decrement aria-label={`减少${label}`} /><NumberInput.Increment aria-label={`增加${label}`} /></NumberInput.Root></Field><Button type="submit" aria-disabled={busy}>{busy ? '应用中…' : '应用'}</Button></form></details>}{error && <Message error>{error}</Message>}</div>;
}
