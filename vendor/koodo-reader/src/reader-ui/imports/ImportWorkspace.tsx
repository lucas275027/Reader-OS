import React from 'react';
import { FileUpload } from '@flowstack-ui/brick';
import { Dialog } from '../overlays/Dialog';
import { Button, Input, Field, Message } from '../primitives/Controls';
import { useImportTask } from './ImportTaskContext';
import { importFileBatch, ImportBatchError } from '../adapters/importCommands';
import css from './ImportWorkspace.module.css';
import type {ImportProgress} from '../adapters/importStage';
type Services = {
  native: boolean;
  accept: string;
  onFile: (file: File, onProgress?: ImportProgress) => Promise<unknown>;
  onUrl: (url: string, signal: AbortSignal, onImportStart: () => void) => Promise<unknown>;
  onPickNative: (folder: boolean) => Promise<File[]>;
  onAfterImport: () => Promise<unknown>;
};
export function ImportWorkspace(p: Services) {
  const task = useImportTask();
  return task.task ? <ImportTaskPanel key={task.task} {...p} mode={task.task} onClose={task.close} /> : null;
}
function ImportTaskPanel(p: Services & {
  mode: 'local' | 'folder' | 'url';
  onClose: () => void;
}) {
  const [files, setFiles] = React.useState<File[]>([]),
    [url, setUrl] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    [downloading, setDownloading] = React.useState(false),
    [error, setError] = React.useState(''),
    [status, setStatus] = React.useState(''),
    active = React.useRef(true),
    abort = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      abort.current?.abort();
    };
  }, []);
  const title = p.mode === 'url' ? '从链接导入' : p.mode === 'folder' ? '导入文件夹' : '导入本地图书';
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      let count = 0;
      const notices: string[] = [];
      if (p.mode === 'url') {
        const controller = new AbortController();
        abort.current = controller;
        setDownloading(true);
        await p.onUrl(url.trim(), controller.signal, () => {
          if (active.current) setDownloading(false);
        });
        count = 1;
      } else {
        const completed = await importFileBatch(files, file => p.onFile(file, (stage, notice) => {
          if (notice && !notices.includes(stage)) notices.push(stage);
          if (active.current) setStatus(`${file.name} · ${stage}`);
        }));
        count = completed.length;
        if (active.current) setFiles([]);
      }
      if (active.current) setStatus(p.mode === 'url' ? '链接内容已处理。' : `已处理 ${count} 本图书。已有图书会保留原记录。${notices.join(" ")}`);
      try {
        await p.onAfterImport();
      } catch (reason) {
        if (active.current) setError('图书已处理，后续同步失败：' + (reason instanceof Error ? reason.message : '请稍后重试同步'));
      }
    } catch (reason) {
      if (active.current) {
        if (reason instanceof ImportBatchError) setFiles(previous => previous.filter(file => !reason.completed.includes(file)));
        setStatus('');
        setError(reason instanceof Error ? reason.message : '导入失败，请重试');
      }
    } finally {
      abort.current = null;
      if (active.current) {
        setBusy(false);
        setDownloading(false);
      }
    }
  };
  const pick = async () => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const selected = await p.onPickNative(p.mode === 'folder');
      if (active.current) setFiles(selected);
    } catch (reason) {
      if (active.current) setError(reason instanceof Error ? reason.message : '读取文件失败');
    } finally {
      if (active.current) {
        setBusy(false);
        setDownloading(false);
      }
    }
  };
  return <Dialog open label={title} description={p.mode === 'url' ? '支持图书下载链接和网页文章。' : '支持常见电子书格式。选择文件后确认导入。'} onClose={() => {
    if (!busy) p.onClose();
  }} footer={<>{busy && p.mode === 'url' && downloading ? <Button onClick={() => abort.current?.abort()}>取消下载</Button> : <Button disabled={busy} onClick={p.onClose}>关闭</Button>}<Button variant="solid" tone="accent" disabled={busy || (p.mode === 'url' ? !url.trim() : !files.length)} onClick={submit}>{busy ? '正在处理…' : p.mode === 'url' ? '导入链接' : `导入所选 · ${files.length}`}</Button></>}><div className={css.form}>{p.mode === 'url' ? <Field label="图书或文章链接"><Input autoFocus type="url" placeholder="https://" value={url} disabled={busy} onChange={e => setUrl(e.currentTarget.value)} /></Field> : <Field label={p.mode === 'folder' ? '图书文件夹' : '图书文件'}><FileUpload.Root files={files} onFilesChange={next => {
          setFiles(next);
          setStatus('');
        }} accept={p.accept} multiple disabled={busy} onRejectedFilesChange={rejected => {
          if (rejected.length) setError(`有 ${rejected.length} 个文件格式不支持，已保留可导入的文件。`);
        }}><FileUpload.HiddenInput {...p.mode === 'folder' ? ({
            webkitdirectory: '',
            directory: ''
          } as any) : {}} />{p.mode === 'local' && <FileUpload.Dropzone>将图书文件拖到这里，或选择本地文件。</FileUpload.Dropzone>}<FileUpload.Trigger onClick={event => {
            if (p.native) {
              event.preventDefault();
              void pick();
            }
          }}>{p.mode === 'folder' ? '选择文件夹' : '选择图书文件'}</FileUpload.Trigger>{files.length > 0 && <FileUpload.ItemGroup>{files.map((file, index) => <FileUpload.Item key={`${file.name}-${index}`} file={file}><FileUpload.ItemName /><FileUpload.ItemSize /><FileUpload.ItemDeleteTrigger aria-label={`移除待导入文件：${file.name}`}>移除</FileUpload.ItemDeleteTrigger></FileUpload.Item>)}</FileUpload.ItemGroup>}</FileUpload.Root></Field>}{p.mode === 'folder' && <Message>将扫描所选文件夹中的图书文件；不支持的文件会被跳过。</Message>}{error && <Message error>{error}</Message>}{status && <Message>{status}</Message>}</div></Dialog>;
}
