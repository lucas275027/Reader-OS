import React from 'react';
import type {NavListProps} from '../../containers/lists/navList/interface';
import DatabaseService from '../../utils/storage/databaseService';
import {createNavigationCommands,loadReadingMarks} from '../adapters/navigationCommands';
import {createAnnotationCommands} from '../adapters/annotationCommands';
import {postAnnotationDelete} from '../../utils/reader/readerCenterAnnotationBridge';
import {formatReadingPercentage} from '../../components/readerKnowledgeCenter/knowledgePresentation';
import {Button,Input,Message} from '../primitives/Controls';
import {Dialog} from '../overlays/Dialog';
import css from './NavigationWorkspace.module.css';
import {NavigationSearchField} from './NavigationSearchSlot';
export function BookmarksPanel(props:NavListProps) {
 const [records,setRecords]=React.useState<any[]>([]),[loading,setLoading]=React.useState(true),[error,setError]=React.useState(''),[query,setQuery]=React.useState(''),[revision,retry]=React.useReducer(n=>n+1,0),[confirm,setConfirm]=React.useState<any>(null),[busy,setBusy]=React.useState(false),[jumping,setJumping]=React.useState(false);
 const mounted=React.useRef(true),live=React.useRef(props),pending=React.useRef(false),deleteTrigger=React.useRef<HTMLElement>(null);live.current=props;
 React.useEffect(()=>{const changed=(e:Event)=>{if((e as CustomEvent).detail?.bookKey===props.currentBook.key)retry();};window.addEventListener('reader-center:annotations-updated',changed);return()=>window.removeEventListener('reader-center:annotations-updated',changed);},[props.currentBook.key]);
 const rendition=props.htmlBook?.key===props.currentBook.key?props.htmlBook.rendition:null;
 const isBookmarkTab=props.currentTab==='bookmarks';
 const bookmarkIndex=isBookmarkTab?props.bookmarks:undefined;
 const noteRevision=isBookmarkTab?undefined:props.notes;
 const highlightRevision=isBookmarkTab?undefined:props.highlights;
 const sortCode=isBookmarkTab?undefined:props.noteSortCode;
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 React.useEffect(()=>{
  let active=true;setLoading(true);setError('');setRecords([]);setQuery('');setConfirm(null);
  loadReadingMarks(props.currentBook.key,props.currentTab,bookmarkIndex || [],DatabaseService,sortCode).then(items=>{if(active){setRecords(items);setLoading(false);}},reason=>{if(active){setError(reason instanceof Error?reason.message:'读取失败，请重试');setLoading(false);}});
  return()=>{active=false;};
 },[props.currentBook.key,props.currentTab,bookmarkIndex,noteRevision,highlightRevision,sortCode,revision]);
 const commands=React.useMemo(()=>createNavigationCommands({bookKey:props.currentBook.key,rendition,
  isCurrent:()=>mounted.current&&live.current.currentBook.key===props.currentBook.key&&live.current.htmlBook?.rendition===rendition,
  onHistory:position=>live.current.handleJumpPosition(position),searchStyle:()=>({})
 }),[props.currentBook.key,rendition]);
 const label=props.currentTab==='bookmarks'?'书签':props.currentTab==='notes'?'笔记':'划线';
 const keyword=query.trim().toLocaleLowerCase(),filtered=records.filter(item=>[item.label,item.chapter,item.text,item.notes,...(item.tag||[])].filter(Boolean).join(' ').toLocaleLowerCase().includes(keyword));
 const remove=async()=>{
  if(pending.current||!confirm)return;pending.current=true;setBusy(true);setError('');
  const book=props.currentBook,item=confirm,tab=props.currentTab;
  try{
   if(live.current.currentBook.key!==book.key)throw new Error('图书已切换，请重新操作');
   if(tab==='bookmarks'){
    const stored=await DatabaseService.getRecord(item.key,'bookmarks');
    if(!stored||stored.bookKey!==book.key)throw new Error('书签已不存在或不属于当前图书');
    await DatabaseService.deleteRecord(item.key,'bookmarks');live.current.handleFetchBookmarks();
   }else{
    const annotation=createAnnotationCommands({bookKey:book.key,store:DatabaseService,rendition,publishUpsert:()=>{},publishDelete:note=>{postAnnotationDelete(note,book);live.current.handleFetchNotes();}});
    await annotation.deleteAnnotation(item.key);
   }
   if(mounted.current&&live.current.currentBook.key===book.key){setRecords(items=>items.filter(record=>record.key!==item.key));setConfirm(null);}
  }catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'删除失败，请重试');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 return <div className={css.workspace}><NavigationSearchField><Input aria-label={`搜索${label}`} placeholder={`搜索${label}、章节或标签`} value={query} onChange={e=>setQuery(e.target.value)}/></NavigationSearchField>{loading?<Message>正在读取{label}…</Message>:!filtered.length&&<Message>{keyword?'没有匹配结果':`本书暂无${label}`}</Message>}{error&&!confirm&&<><Message error>{error}</Message><Button onClick={retry}>重新读取</Button></>}{filtered.map(item=><article className={css.mark} key={item.key}><span className={css.meta}>{item.chapter || '未标章节'} · {formatReadingPercentage(item.percentage) || '进度未知'}</span>{props.currentTab==='bookmarks'?<p>{item.label || '未命名书签'}</p>:<><blockquote className={css.quote}>{item.text}</blockquote>{item.notes&&item.notes!=='annotation'&&<p>{item.notes}</p>}<span className={css.meta}>{(item.tag || []).map((tag:string)=>`#${tag}`).join(' ')}</span></>}<div className={css.actions}><Button size="sm" variant="ghost" tone="neutral" aria-disabled={jumping} onClick={async()=>{
  if(pending.current)return;pending.current=true;setJumping(true);setError('');try{await commands.jump(item);}catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'无法返回原文');}finally{pending.current=false;if(mounted.current)setJumping(false);}
 }}>回到原文</Button><Button size="sm" variant="ghost" tone="neutral" onClick={e=>{(deleteTrigger as React.MutableRefObject<HTMLElement|null>).current=e.currentTarget;setError('');setConfirm(item);}}>删除{label}</Button></div></article>)}{confirm&&<Dialog open label={`删除${label}`} triggerRef={deleteTrigger} onClose={()=>{if(!busy)setConfirm(null);}} footer={<><Button disabled={busy} onClick={()=>setConfirm(null)}>取消</Button><Button disabled={busy} onClick={remove}>{busy?'正在删除…':'确认删除'}</Button></>}><p>删除后将无法从这里恢复。{props.currentTab!=='bookmarks'?'对应的原文标注也会移除。':''}</p>{error&&<Message error>{error}</Message>}</Dialog>}</div>;
}
