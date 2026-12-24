import React from 'react';
import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
import { renderReaderCenterKnowledgeCardPoster, sanitizeKnowledgeCardPosterFilename, type ReaderCenterKnowledgeCardPosterTheme } from '../../utils/reader/readerCenterKnowledgeCardPoster';
import { Dialog } from '../overlays/Dialog';
import { Button, Select, Message } from '../primitives/Controls';
import { portableKnowledgeMarkdown, type PublicKnowledgeSource } from './portableMarkdown';
import css from './KnowledgeSharePanel.module.css';
interface Props {
  card: KnowledgeCardSummary;
  source?: PublicKnowledgeSource;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLElement>;
}
const pngBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('知识卡图片生成失败')), 'image/png'));
export function KnowledgeSharePanel({
  card,
  source,
  onClose,
  triggerRef
}: Props) {
  const [theme, setTheme] = React.useState<ReaderCenterKnowledgeCardPosterTheme>('light');
  const [preview, setPreview] = React.useState(''),
    [error, setError] = React.useState(''),
    [status, setStatus] = React.useState(''),
    [busy, setBusy] = React.useState(false);
  const generation = React.useRef(0),
    running = React.useRef(false);
  const canvas = React.useRef<HTMLCanvasElement | null>(null);
  const [revision,regenerate]=React.useReducer(n=>n+1,0);
  React.useEffect(() => {
    generation.current++;
    running.current = false;
    setBusy(false);
    setError('');
    setStatus('');
    canvas.current=null;
    try {
      const next=renderReaderCenterKnowledgeCardPoster({
        title:card.title,statement:card.statement,createdAt:Date.now(),
        quote:source?.quote || '',bookTitle:source?.bookTitle || '',chapter:source?.chapter || '',tags:card.tags
      },theme);
      canvas.current=next;
      setPreview(next.toDataURL('image/png'));
    } catch (reason) {
      setPreview('');
      setError(reason instanceof Error ? reason.message : '知识卡生成失败');
    }
    return () => {generation.current++;};
  }, [card.title,card.statement,card.tags,source,theme,revision]);
  const generatedCanvas=()=>{if(!canvas.current)throw new Error('请先重新生成知识卡');return canvas.current;};
  const run = async (action: () => Promise<void>, success: string) => {
    if (running.current) return;
    const token = generation.current;
    running.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
      if (token === generation.current) setStatus(success);
    } catch (reason) {
      if (token === generation.current) setError(reason instanceof Error ? reason.message : '导出失败，请重试');
    } finally {
      if (token === generation.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };
  const download = () => run(async () => {
    const token = generation.current;
    const blob = await pngBlob(generatedCanvas());
    if (token !== generation.current) return;
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = sanitizeKnowledgeCardPosterFilename(card.title);
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      URL.revokeObjectURL(url);
    }
  }, 'PNG 已导出');
  const copyImage = () => run(async () => {
    const token = generation.current;
    const blob = await pngBlob(generatedCanvas());
    if (token !== generation.current) return;
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('当前环境不支持复制图片，请导出 PNG');
    await navigator.clipboard.write([new ClipboardItem({
      'image/png': blob
    })]);
  }, '图片已复制');
  const copyMarkdown = () => run(async () => {
    if (!navigator.clipboard?.writeText) throw new Error('当前环境无法访问剪贴板，请检查权限');
    await navigator.clipboard.writeText(portableKnowledgeMarkdown(card, source));
  }, 'Markdown 已复制');
  return <Dialog open label="分享知识卡" description="预览完整卡片，再选择导出方式。" triggerRef={triggerRef} onClose={() => {
    if (!busy) onClose();
  }} footer={<div className={css.actions}><Button disabled={busy} onClick={copyMarkdown}>复制 Markdown</Button><Button disabled={busy || !preview} onClick={copyImage}>复制图片</Button><Button disabled={busy || !preview} variant="solid" tone="accent" onClick={download}>{busy ? '处理中…' : '导出 PNG'}</Button></div>}><div className={css.content}><div className={css.options}><Select label="卡片样式" value={theme} onChange={value => setTheme((value as ReaderCenterKnowledgeCardPosterTheme))} options={[{
          value: 'light',
          label: '浅色卡片'
        }, {
          value: 'dark',
          label: '深色卡片'
        }]} /><span>PNG · 1080 × 1440</span><Button disabled={busy} onClick={regenerate}>重新生成</Button></div>{!source?.bookTitle && <Message>这张卡片暂无可用的图书来源信息。</Message>}<div className={css.preview} aria-label="知识卡图片预览">{preview && <img src={preview} alt={`${card.title} 知识卡预览`} />}</div>{error && <Message error>{error}</Message>}{status && <Message>{status}</Message>}</div></Dialog>;
}
