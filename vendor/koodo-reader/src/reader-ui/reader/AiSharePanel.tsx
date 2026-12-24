import React from 'react';
import {saveAs} from 'file-saver';
import {Dialog} from '../overlays/Dialog';
import {Button,Message} from '../primitives/Controls';
import {ReaderCenterAiPosterContent,renderReaderCenterAiPosterCanvas} from '../../utils/reader/readerCenterAiPoster';
import css from '../knowledge/KnowledgeSharePanel.module.css';
import styles from './AiSharePanel.module.css';
export function AiSharePanel({poster,onClose}:{poster:ReaderCenterAiPosterContent;onClose:()=>void}) {
 const [zoom,setZoom]=React.useState(false);
 const [preview,setPreview]=React.useState(''),[error,setError]=React.useState(''),[status,setStatus]=React.useState(''),[busy,setBusy]=React.useState(false);
 const cached=React.useRef<HTMLCanvasElement|null>(null);
 const generation=React.useRef(0),pending=React.useRef(false);
 React.useEffect(()=>{generation.current++;pending.current=false;setBusy(false);setStatus('');try{cached.current=renderReaderCenterAiPosterCanvas(poster);setPreview(cached.current.toDataURL('image/png'));setError('');}catch(reason){setError(reason instanceof Error?reason.message:'海报生成失败');}return()=>{generation.current++;};},[poster]);
 const run=async(copy:boolean)=>{
  if(pending.current)return;pending.current=true;setBusy(true);setError('');setStatus('');const token=generation.current;
  try {
   const canvas=cached.current;if(!canvas)throw new Error('请重新打开海报预览');const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('海报生成失败，请重试')),'image/png'));
   if(token!==generation.current)return;
   if(copy){if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('当前环境不支持复制图片，请导出 PNG');await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);}
   else saveAs(blob,`${(poster.bookTitle||'Reader-OS').replace(/[\\/:*?"<>|]/g,'-')}-AI阅读洞察.png`);
   if(token===generation.current)setStatus(copy?'图片已复制':'PNG 文件已生成');
  }catch(reason){if(token===generation.current)setError(reason instanceof Error?reason.message:'操作失败，请重试');}
  finally{if(token===generation.current){pending.current=false;setBusy(false);}}
 };
 return <Dialog open label="AI 阅读洞察预览" onClose={()=>{if(!busy)onClose();}} footer={<div className={css.actions}><Button disabled={busy||!preview} onClick={()=>void run(true)}>复制图片</Button><Button disabled={busy||!preview} variant="solid" tone="accent" onClick={()=>void run(false)}>{busy?'处理中…':'导出 PNG'}</Button></div>}><div className={css.content}><div className={styles.previewTools}><p>预览海报，长内容可放大后滚动查看。</p><Button size="sm" variant="ghost" tone="neutral" aria-pressed={zoom} onClick={()=>setZoom(old=>!old)}>{zoom?'查看全图':'放大阅读'}</Button></div><div className={`${css.preview}${zoom?' '+styles.zoomed:''}`}>{preview&&<img src={preview} alt="AI 阅读洞察海报预览"/>}</div>{error&&<Message error>{error}</Message>}{status&&<Message>{status}</Message>}</div></Dialog>;
}
