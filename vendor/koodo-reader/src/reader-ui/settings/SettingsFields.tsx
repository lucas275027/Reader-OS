import React from 'react';
import { Switch } from '@flowstack-ui/brick';
import { Message } from '../primitives/Controls';
import css from './SettingsWorkspace.module.css';
export function SettingsSection({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) {
  return <section className={css.section}><h3>{title}</h3><div className={css.fields}>{children}</div></section>;
}
export function SettingsToggle({
  label,
  description,
  checked,
  onChange,
  readOnly = false
}: {
  label: string;
  description?: string;
  checked: boolean;
  readOnly?: boolean;
  onChange: (checked: boolean) => void | Promise<void>;
}) {
  const id = React.useId(),
    [error, setError] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    active = React.useRef(true);
  React.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return <div className={css.field}><div className={css.row}><label htmlFor={id}>{label}</label><Switch.Root id={id} checked={checked} readOnly={busy || readOnly} onCheckedChange={async next => {
        if (busy || readOnly) return;
        setError('');
        setBusy(true);
        try {
          await onChange(next);
        } catch (reason) {
          if (active.current) setError(reason instanceof Error ? reason.message : '设置保存失败，请重试');
        } finally {
          if (active.current) setBusy(false);
        }
      }} aria-describedby={description ? id + '-description' : undefined}><Switch.Thumb aria-hidden="true" /></Switch.Root></div>{description && <p id={id + '-description'}>{description}</p>}{error && <Message error>{error}</Message>}</div>;
}
