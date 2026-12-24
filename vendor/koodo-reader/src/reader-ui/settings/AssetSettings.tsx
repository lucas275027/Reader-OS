import React from 'react';
import { FileUpload } from '@flowstack-ui/brick';
import { Dialog } from '../overlays/Dialog';
import { Button, Field, Message } from '../primitives/Controls';
import css from './SettingsWorkspace.module.css';
export function AssetImport({
  label,
  accept,
  onImport
}: {
  label: string;
  accept: string;
  onImport: (file: File) => Promise<unknown>;
}) {
  const [files, setFiles] = React.useState<File[]>([]),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState(''),
    active = React.useRef(true);
  React.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const importFile = async (next: File[]) => {
    if (!next[0] || busy) return;
    setFiles(next);
    setBusy(true);
    setError('');
    try {
      await onImport(next[0]);
    } catch (reason) {
      if (active.current) setError(reason instanceof Error ? reason.message : '导入失败，请重试');
    } finally {
      if (active.current) {
        setBusy(false);
        setFiles([]);
      }
    }
  };
  return <Field label={accept === 'image/*' ? '图片文件' : '字体文件'}><FileUpload.Root files={files} onFilesChange={importFile} accept={accept} maxFiles={1} disabled={busy} onRejectedFilesChange={rejected => {
      if (rejected.length) setError('文件格式不支持，请重新选择。');
    }}><FileUpload.HiddenInput /><FileUpload.Trigger>{busy ? '正在导入…' : label}</FileUpload.Trigger></FileUpload.Root>{error && <Message error>{error}</Message>}</Field>;
}
export function AssetList({
  items,
  loading,
  onPreview,
  onRemove,
  previewLabel='预览',
  itemLabel='资源'
}: {
  items: {
    id: string;
    name: string;
    description: string;
    preview?: React.ReactNode;
  }[];
  loading: boolean;
  previewLabel?:string;
  itemLabel?:string;
  onPreview?: (id: string) => void;
  onRemove: (id: string) => Promise<unknown>;
}) {
  const [removing, setRemoving] = React.useState<string | null>(null),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  return <>{loading ? <Message>正在加载…</Message> : !items.length ? <Message>还没有导入资源。</Message> : <div className={css.fields}>{items.map(item => <div className={css.assetRow} key={item.id}>{item.preview}<div className={css.assetCopy}><strong>{item.name}</strong><p>{item.description}</p></div><div className={css.actions}>{onPreview && <Button onClick={() => onPreview(item.id)}>{previewLabel}</Button>}<Button tone="danger" onClick={() => {
            setError('');
            setRemoving(item.id);
          }}>删除</Button></div></div>)}</div>}{removing && <Dialog open label={`删除${itemLabel}？`} onClose={() => {
      if (!busy) setRemoving(null);
    }} footer={<><Button disabled={busy} onClick={() => setRemoving(null)}>保留</Button><Button tone="danger" disabled={busy} onClick={async () => {
        setBusy(true);
        setError('');
        try {
          await onRemove(removing);
          setRemoving(null);
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : '删除失败，请重试');
        } finally {
          setBusy(false);
        }
      }}>{busy ? '正在删除…' : '删除'+itemLabel}</Button></>}>删除“{items.find(item => item.id === removing)?.name}”后，需要重新添加才能再次使用。{error && <Message error>{error}</Message>}</Dialog>}</>;
}
