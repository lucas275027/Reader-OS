import React from 'react';
import { Tabs } from '@flowstack-ui/brick';
import { Button, Message } from '../primitives/Controls';
import css from './AppearancePanel.module.css';
export function AppearancePanel({
  reading,
  typography,
  advanced,
  preferences,
  onReset
}: {
  reading: React.ReactNode;
  typography: React.ReactNode;
  advanced: React.ReactNode;
  preferences?: React.ReactNode;
  onReset: () => Promise<unknown>;
}) {
  const [tab,setTab]=React.useState('reading');
  React.useEffect(()=>{const open=()=>setTab('preferences');window.addEventListener('reader-open-resources',open);return()=>window.removeEventListener('reader-open-resources',open);},[]);
  const [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState(''),
    [status, setStatus] = React.useState(''),
    active = React.useRef(true);
  React.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return <div className={css.appearance}><Tabs.Root value={tab} onValueChange={setTab}><Tabs.List className={css.appearanceTabs} aria-label="阅读选项"><Tabs.Trigger value="reading">字体</Tabs.Trigger><Tabs.Trigger value="advanced">排版</Tabs.Trigger><Tabs.Trigger value="preferences">阅读</Tabs.Trigger></Tabs.List><Tabs.Content value="reading" keepMounted inset="none"><div className={css.fields}>{typography}</div></Tabs.Content><Tabs.Content value="advanced" keepMounted inset="none"><div className={css.fields}><section className={css.group}>{reading}</section>{advanced}<Button size="sm" variant="ghost" tone="neutral" disabled={busy} onClick={async () => {
            if (busy) return;
            setBusy(true);
            setError('');
            setStatus('');
            try {
              await onReset();
              if (active.current) setStatus('已恢复默认排版');
            } catch (reason) {
              if (active.current) setError(reason instanceof Error ? reason.message : '恢复失败，请重试');
            } finally {
              if (active.current) setBusy(false);
            }
          }}>{busy ? '正在恢复…' : '恢复默认排版'}</Button>{error && <Message error>{error}</Message>}{status && <Message>{status}</Message>}</div></Tabs.Content><Tabs.Content value="preferences" keepMounted inset="none"><div className={css.fields}>{preferences}</div></Tabs.Content></Tabs.Root></div>;
}
