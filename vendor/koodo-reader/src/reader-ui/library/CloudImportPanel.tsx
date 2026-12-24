import React from 'react';
import { Dialog } from '../overlays/Dialog';
import { Button, Message } from '../primitives/Controls';
import css from './LibraryTasks.module.css';
export type CloudFile = {
  name: string;
  path: string;
  size: number;
  type: string;
  modified: string;
};
export function CloudImportPanel(p: {
  drive: string;
  path: string;
  sources: {
    value: string;
    label: string;
  }[];
  files: CloudFile[];
  selected: CloudFile[];
  loading: boolean;
  onClose: () => void;
  onSource: (source: string) => unknown;
  onOpen: (file: CloudFile) => unknown;
  onFolder: (file: CloudFile) => unknown;
  onToggle: (file: CloudFile) => void;
  onBack: () => unknown;
  onImport: () => unknown;
  onRetry: () => unknown;
}) {
  const [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const run = async (job: () => unknown) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '导入失败，请重试');
    } finally {
      setBusy(false);
    }
  };
  return <Dialog open label="从云端导入" description="选择已配置的数据源，浏览文件后导入图书。" onClose={() => {
    if (!busy) p.onClose();
  }} footer={p.drive && <><Button disabled={busy || p.loading} onClick={() => run(p.onBack)}>返回上一级</Button><Button variant="solid" tone="accent" disabled={busy || !p.selected.length} onClick={() => run(p.onImport)}>{busy ? '正在处理…' : `导入所选 · ${p.selected.length}`}</Button></>}><div className={css.form}>{error && <Message error>{error}</Message>}{!p.drive ? p.sources.map(source => <Button key={source.value} disabled={busy} onClick={() => run(() => p.onSource(source.value))}>{source.label}</Button>) : <><Button disabled={busy || p.loading} onClick={() => run(p.onRetry)}>刷新当前文件夹</Button><p className={css.path}>{p.sources.find(s => s.value === p.drive)?.label || p.drive} / {p.path || '根目录'}</p>{p.loading ? <Message>正在读取文件列表…</Message> : !p.files.length ? <Message>此文件夹为空。</Message> : p.files.map(file => <div className={css.shelfRow} key={file.path || file.name}><strong>{file.name}</strong>{file.type === 'folder' ? <div className={css.shelfActions}><Button disabled={busy} onClick={() => run(() => p.onOpen(file))}>打开文件夹</Button><Button disabled={busy} onClick={() => run(() => p.onFolder(file))}>导入整个文件夹</Button></div> : <div className={css.shelfActions}><span>{(file.size / 1024 / 1024).toFixed(2)} MB</span><Button disabled={busy} aria-pressed={p.selected.some(s => s.path === file.path)} onClick={() => p.onToggle(file)}>{p.selected.some(s => s.path === file.path) ? '已选' : '选择'}</Button><Button disabled={busy} onClick={() => run(() => p.onOpen(file))}>导入</Button></div>}</div>)}</>}</div></Dialog>;
}
