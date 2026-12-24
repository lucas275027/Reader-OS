import React from 'react';
import type Book from '../../models/Book';
import {PRIMARY_CATEGORIES,PrimaryCategory} from '../../models/bookCategories';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
import DatabaseService from '../../utils/storage/databaseService';
import {requestReaderCenterAi,openReaderCenterAiSettings} from '../../utils/reader/readerCenterHostBridge';
import {publishBookMetadata} from '../../utils/reader/bookMetadataVaultBridge';
import {withMetadataLock} from '../../utils/reader/bookMetadataSync';
import {classificationInput,parseClassifications,applyClassification,ClassificationProposal,ClassificationRecovery,ClassificationSaveError} from '../adapters/bookClassification';
import {Dialog} from '../overlays/Dialog';
import {Button,Select,Message} from '../primitives/Controls';
import css from './BookClassificationDialog.module.css';
export function BookClassificationDialog({onClose}:{onClose:()=>void}){
 const [books,setBooks]=React.useState<Book[]>([]),[loaded,setLoaded]=React.useState(false),[proposals,setProposals]=React.useState<ClassificationProposal[]>([]),[selected,setSelected]=React.useState<string[]>([]),[busy,setBusy]=React.useState<'recommend'|'apply'|''>(''),[status,setStatus]=React.useState(''),[error,setError]=React.useState(''),[failures,setFailures]=React.useState<Record<string,string>>({});
 const task=React.useRef<AbortController|null>(null),alive=React.useRef(true),receipts=React.useRef<Record<string,ClassificationRecovery>>({});
 const deleted=(key:string)=>(ConfigService.getAllListConfig('deletedBooks')||[]).includes(key);
 const load=()=>DatabaseService.getAllRecords('books').then(rows=>{if(alive.current){setBooks(rows||[]);setLoaded(true);}},()=>{if(alive.current)setError('无法读取书库，请关闭后重新打开。');});
 React.useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false;task.current?.abort();};},[]);
 const eligible=books.filter(b=>!deleted(b.key)&&b.primaryCategory===undefined),pending=eligible.filter(b=>!proposals.some(p=>p.key===b.key));
 const generate=async()=>{
  if(task.current)return;const controller=new AbortController();task.current=controller;setBusy('recommend');setError('');setStatus('正在读取最新书库…');let done=0;
  try{
   const fresh:Book[]=await DatabaseService.getAllRecords('books');if(controller.signal.aborted)return;setBooks(fresh);
   const candidates=fresh.filter(b=>!deleted(b.key)&&b.primaryCategory===undefined&&!proposals.some(p=>p.key===b.key));
   if(!candidates.length){setStatus('没有需要推荐的图书，已有主分类保持不变。');return;}
   for(let offset=0;offset<candidates.length;offset+=8){
    if(controller.signal.aborted)break;const batch=candidates.slice(offset,offset+8);setStatus(`正在分析 ${offset+1}—${offset+batch.length} / ${candidates.length} 本…`);
    const context=JSON.stringify({books:batch.map(classificationInput)});if(context.length>38000)throw Error('本批书目资料过长，请先缩短简介后重试');
    const raw=await requestReaderCenterAi({purpose:'book-classification',bookKey:'classification',bookTitle:'书库主分类',chapter:'',question:'按固定的三个主分类和未分类，为每个key推荐一个主分类、跨领域标签、把握程度和理由。严格返回JSON。',selectedText:'',context,history:[]},{signal:controller.signal,timeoutMs:90000});
    if(controller.signal.aborted||!alive.current)break;const next=parseClassifications(raw,batch);setProposals(old=>[...old,...next]);setSelected(old=>[...new Set([...old,...next.filter(p=>p.confidence==='high'&&p.category!=='未分类').map(p=>p.key)])]);done+=batch.length;
   }
   if(alive.current)setStatus(`已推荐 ${done} 本。${controller.signal.aborted?'已停止，保留本次已完成的建议。':'请核对后应用；需要核对或未分类的书不会默认选中。'}`);
  }catch(e){if(alive.current&&!controller.signal.aborted)setError(e instanceof Error?e.message:'推荐失败，请重试；已完成建议保留。');}
  finally{if(task.current===controller){task.current=null;if(alive.current)setBusy('');}}
 };
 const apply=async()=>{
  if(task.current||!selected.length)return;const controller=new AbortController();task.current=controller;setBusy('apply');setError('');setFailures({});let saved=0,failed=0;
  try{for(const proposal of proposals.filter(p=>selected.includes(p.key))){
   if(controller.signal.aborted)break;if(alive.current)setStatus(`正在保存：${books.find(b=>b.key===proposal.key)?.name||proposal.key}`);
   try{await applyClassification(proposal,{get:key=>DatabaseService.getRecord(key,'books'),deleted,publish:publishBookMetadata,save:b=>DatabaseService.updateRecord(b,'books'),exclusive:withMetadataLock},receipts.current[proposal.key]);delete receipts.current[proposal.key];saved++;if(alive.current){setProposals(old=>old.filter(p=>p.key!==proposal.key));setSelected(old=>old.filter(k=>k!==proposal.key));}}
   catch(e){failed++;if(e instanceof ClassificationSaveError)receipts.current[proposal.key]=e.recovery;if(alive.current)setFailures(old=>({...old,[proposal.key]:e instanceof Error?e.message:'保存失败，请重试'}));}
  }}finally{window.dispatchEvent(new Event('reader-center:inventory-updated'));if(alive.current){await load();setStatus(`已应用 ${saved} 本，失败 ${failed} 本。${controller.signal.aborted?'已停止后续处理。':'未选中或未成功的建议保留在列表中，可核对后继续。'}`);setBusy('');}task.current=null;}
 };
 const stop=()=>{task.current?.abort();setStatus(busy==='apply'?'当前图书保存完成后停止，保留已保存结果。':'已停止等待，已完成建议保留。');};
 return <Dialog open label="AI 分类推荐" description="一个主分类，多个跨领域标签。" onClose={()=>{task.current?.abort();onClose();}} footer={<><Button onClick={()=>{task.current?.abort();onClose();}}>关闭</Button>{busy?<Button onClick={stop}>停止后续处理</Button>:<Button variant="solid" tone="accent" disabled={!selected.length} onClick={()=>void apply()}>应用所选 · {selected.length}</Button>}</>}><div className={css.workspace}>{proposals.length?<details className={css.rules}><summary>分类规则与 AI 数据范围</summary><div className={css.summary}><span className={css.kicker}>固定的三个一级分类</span><div className={css.taxonomy}>{PRIMARY_CATEGORIES.map(c=><span key={c}>{c}</span>)}</div><p>不属于这三个领域的书留在“未分类”。已有主分类不覆盖，已有标签保留。</p></div><p className={css.notice}>使用已配置的 AI 问书服务。点击生成后，逐批发送书名、作者、出版社、简介片段和已有标签；不发送正文、笔记、封面或文件路径。生成建议不会直接修改书库。</p><Button variant="ghost" size="sm" disabled={!!busy} onClick={()=>openReaderCenterAiSettings()}>AI 服务设置</Button></details>:<><div className={css.summary}><span className={css.kicker}>固定的三个一级分类</span><div className={css.taxonomy}>{PRIMARY_CATEGORIES.map(c=><span key={c}>{c}</span>)}</div><p>不属于这三个领域的书留在“未分类”。已有主分类不覆盖，已有标签保留。</p></div><p className={css.notice}>使用已配置的 AI 问书服务。点击生成后，逐批发送书名、作者、出版社、简介片段和已有标签；不发送正文、笔记、封面或文件路径。生成建议不会直接修改书库。</p><Button variant="ghost" size="sm" disabled={!!busy} onClick={()=>openReaderCenterAiSettings()}>AI 服务设置</Button></>}{(!proposals.length||pending.length>0)&&<><div className={css.actions}><p>{loaded?`尚未确定主分类 ${eligible.length} 本 · 待分析 ${pending.length} 本`:'正在读取书库…'}</p><Button disabled={!!busy||!loaded||!pending.length} onClick={()=>void generate()}>生成分类推荐</Button></div></>}{status&&<Message>{status}</Message>}{error&&<Message error>{error}</Message>}{!!proposals.length&&<><div className={css.selection}><strong>待核对建议 · {proposals.length}</strong><Button size="sm" disabled={!!busy} onClick={()=>setSelected(proposals.filter(p=>p.confidence==='high'&&p.category!=='未分类').map(p=>p.key))}>选中较高把握</Button><Button size="sm" disabled={!!busy} onClick={()=>setSelected([])}>取消全选</Button></div>{proposals.map(p=><section className={css.proposal} key={p.key} aria-label={`分类建议：${books.find(b=>b.key===p.key)?.name||p.key}`}><header><Button size="sm" disabled={!!busy} aria-label={`选择分类建议：${p.key}`} aria-pressed={selected.includes(p.key)} onClick={()=>setSelected(old=>old.includes(p.key)?old.filter(k=>k!==p.key):[...old,p.key])}>{selected.includes(p.key)?'已选':'选择'}</Button><h3>{books.find(b=>b.key===p.key)?.name||p.key}</h3><span className={css.confidence} data-confidence={p.confidence}>{p.confidence==='high'?'较高把握':p.confidence==='medium'?'需要核对':'资料不足'}</span></header><Select label="建议主分类" value={p.category} onChange={value=>{if(!busy&&!receipts.current[p.key])setProposals(old=>old.map(row=>row.key===p.key?{...row,category:value as PrimaryCategory,manualOverride:true}:row));}} options={[...PRIMARY_CATEGORIES,'未分类'].map(value=>({value,label:value}))}/><p>{p.reason}</p><div className={css.tags}><span>补充标签</span>{p.tags.length?p.tags.map(t=><span key={t}>#{t}</span>):<span>无新增标签</span>}</div>{failures[p.key]&&<Message error>{failures[p.key]}</Message>}</section>)}</>}</div></Dialog>;
}
