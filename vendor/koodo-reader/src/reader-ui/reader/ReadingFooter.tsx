import React from 'react';
import {Slider} from '@flowstack-ui/brick';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
import type {ReaderProps} from '../../pages/reader/interface';
import {getReaderPageProgress} from '../../utils/reader/bookPageProgress';
import {createReaderEngine,subscribeRendition} from '../adapters/readerEngine';
import {chapterPagesLeft,pagePreview,countBookCharacters,remainingCharacters} from '../adapters/readingStatistics';
import {Button} from '../primitives/Controls';
import css from './ReaderChrome.module.css';
type PageDrag = {
 map: unknown;
 requested: number;
 displayed: number | null;
 frame: number | null;
 running: boolean;
 released: boolean;
};
type Props=Pick<ReaderProps,'currentBook'|'htmlBook'|'readerMode'|'percentage'|'handleFetchPercentage'> & {blocked:boolean;onProgress:(trigger:HTMLButtonElement)=>void};
export function ReadingFooter(p:Props){
 const rendition=p.htmlBook && p.htmlBook.key===p.currentBook.key?p.htmlBook.rendition:null;
 const nativePages=p.currentBook.format==='PDF'&&!ConfigService.getAllListConfig('convertPDFBooks').includes(p.currentBook.key)||p.currentBook.format?.startsWith('CB');
 const [snapshot,setSnapshot]=React.useState({currentPage:0,totalPage:0,ready:false,percentage:0,left:null as number|null});
 const [draft,setDraft]=React.useState<number|null>(null),[active,setActive]=React.useState(true),[info,setInfo]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[words,setWords]=React.useState({total:'',remaining:'',chapter:'',error:''});
 const live=React.useRef(p);live.current=p;
 const generation=React.useRef(0),session=React.useRef<{ready:boolean;max:number;map:unknown}|null>(null);
 const owned=React.useRef(true),inFlight=React.useRef(false),timer=React.useRef<ReturnType<typeof setTimeout>>(),hovering=React.useRef(false),root=React.useRef<HTMLDivElement>(null);
 const wake=React.useCallback(()=>{setActive(true);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{if(!hovering.current)setActive(false);},2000);},[]);
 const engine=React.useMemo(()=>createReaderEngine({rendition,nativePages,chapterCount:p.htmlBook?.flattenChapters?.length || 0,save:position=>{
  if(!owned.current||live.current.htmlBook?.rendition!==rendition)return;
  ConfigService.setObjectConfig(p.currentBook.key,position,'recordLocation');live.current.handleFetchPercentage(live.current.currentBook);
 }}),[rendition,nativePages,p.currentBook.key,p.htmlBook?.flattenChapters?.length]);
 React.useEffect(()=>{
  owned.current=true;generation.current++;inFlight.current=false;session.current=null;setBusy(false);let disposed=false,sequence=0;const docs=new Set<Document>();
  setSnapshot({currentPage:0,totalPage:0,ready:false,percentage:0,left:null});setDraft(null);setInfo(false);setError('');
  const refresh=async()=>{
   const id=++sequence;if(!rendition)return;
   try{
    // htmlBook is published before the initial text layout; never cache pagination for an empty iframe.
    if(!nativePages&&typeof rendition.getDocument==='function'&&!rendition.getDocument()?.body?.textContent?.trim())return;
    const updating=rendition.ensureBookPagination?.();void updating?.catch?.(()=>{});
    const pages=await getReaderPageProgress(rendition,nativePages);if(disposed||id!==sequence)return;
    const pos=rendition.getPosition?.() || {},percent=Number(pos.percentage??live.current.percentage??0);
    setSnapshot({currentPage:pages?.currentPage||0,totalPage:pages?.totalPage||0,ready:!!pages?.isReady,percentage:Number.isFinite(percent)?Math.max(0,Math.min(100,percent<=1?percent*100:percent)):0,left:pages?.isReady?chapterPagesLeft(rendition.bookPageMap,Number(pos.chapterDocIndex),Math.min(pages.totalPage,pages.currentPage+(live.current.readerMode==='double'?1:0))):null});
   }catch{if(!disposed)setError('页码暂不可用，仍可按阅读进度定位');}
  };
  const pointer=(event:Event)=>{const node=event.target as HTMLElement;if(root.current?.contains(node))return;const e=event as PointerEvent;const local=docs.has(event.currentTarget as Document);const bottom=local?((event.currentTarget as Document).defaultView?.innerHeight || 0):window.innerHeight;if(e.clientY>bottom-90)wake();};
  const activity=()=>wake();
  const events=['wheel','touchmove','keydown','scroll'];
  const attach=(target:Document|Window,add:boolean)=>{events.forEach(name=>add?target.addEventListener(name,activity,{passive:true,capture:true}):target.removeEventListener(name,activity,true));add?target.addEventListener('pointermove',pointer):target.removeEventListener('pointermove',pointer);add?target.addEventListener('load',bindDoc,true):target.removeEventListener('load',bindDoc,true);};
  const bindDoc=()=>{
   const next=new Set<Document>();const collect=(doc:Document)=>{if(next.has(doc))return;next.add(doc);doc.querySelectorAll('iframe').forEach(frame=>{try{if(frame.contentDocument)collect(frame.contentDocument);}catch{/* Cross-origin frames do not expose their documents. */}});};
   const outer=rendition?.getDocument?.();if(outer)collect(outer);
   docs.forEach(doc=>{if(!next.has(doc)){attach(doc,false);docs.delete(doc);}});next.forEach(doc=>{if(!docs.has(doc)){docs.add(doc);attach(doc,true);}});
  };
  const changed=()=>{bindDoc();wake();void refresh();};
  attach(window,true);bindDoc();wake();void refresh();
  const stop=rendition?subscribeRendition(rendition,['page-changed','rendered','book-pagination-changed'],changed):()=>{};
  return()=>{disposed=true;owned.current=false;generation.current++;sequence++;stop();attach(window,false);docs.forEach(doc=>attach(doc,false));docs.clear();if(timer.current)clearTimeout(timer.current);};
 },[rendition,nativePages,p.currentBook.key,wake]);
 const [counts,setCounts]=React.useState<Awaited<ReturnType<typeof countBookCharacters>>|null>(null);
 React.useEffect(()=>{setCounts(null);setWords({total:'',remaining:'',chapter:'',error:''});},[rendition]);
 React.useEffect(()=>{
  if(!info||!rendition||counts)return;const controller=new AbortController();let disposed=false;
  countBookCharacters(rendition,controller.signal,nativePages?p.currentBook.format:'').then(result=>{if(!disposed){setCounts(result);setWords(w=>({...w,total:result.total.toLocaleString(),error:''}));}},reason=>{if(!disposed)setWords({total:'',remaining:'',chapter:'',error:reason instanceof Error?reason.message:'统计暂不可用'});});
  return()=>{disposed=true;controller.abort();};
 },[info,rendition,counts,nativePages,p.currentBook.format]);
 React.useEffect(()=>{
  if(!info||!rendition||!counts)return;const controller=new AbortController();let disposed=false;
  remainingCharacters(rendition,counts,controller.signal).then(rest=>{if(!disposed)setWords(w=>({...w,remaining:rest?rest.book.toLocaleString():'无法精确定位',chapter:rest?rest.chapter.toLocaleString():'无法精确定位'}));},()=>{if(!disposed)setWords(w=>({...w,remaining:'暂不可用',chapter:'暂不可用'}));});
  return()=>{disposed=true;controller.abort();};
 },[info,rendition,counts,snapshot.currentPage,snapshot.percentage]);
 const availableReady=snapshot.ready&&snapshot.totalPage>0,availableMax=availableReady?snapshot.totalPage:100;
 const ready=session.current?.ready??availableReady,max=session.current?.max??availableMax,value=draft??(ready?snapshot.currentPage:snapshot.percentage);
 const pageLabel=(page:number)=>p.readerMode==='double'&&page<snapshot.totalPage?`${page}–${page+1}`:String(page);
 const preview=ready?pagePreview(rendition?.bookPageMap,value,rendition?.getChapterDoc?.()||[]):'';
 const jump=async(value:number)=>{
  if(inFlight.current)return;const token=generation.current;
  const drag=session.current;
  if(drag&&(drag.ready!==availableReady || (drag.ready && drag.map!==rendition?.bookPageMap))){session.current=null;setDraft(null);setError('版面已更新，请重新选择位置');wake();return;}
  inFlight.current=true;setBusy(true);setError('');
  try{await engine.navigate({kind:ready?'page':'percentage',value});}
  catch(reason){if(owned.current&&token===generation.current)setError(reason instanceof Error?reason.message:'定位失败，请重试');}
  finally{if(owned.current&&token===generation.current){inFlight.current=false;session.current=null;setBusy(false);setDraft(null);wake();}}
 };
 const stageValue=(values:number|number[])=>{
  session.current??={ready:availableReady,max:availableMax,map:rendition?.bookPageMap};
  setDraft(Array.isArray(values)?values[0]:values);
  wake();
 };
 const cancelDraft=()=>{
  session.current=null;
  setDraft(null);
 };
 const valueText=(target:number)=>ready?`第 ${Math.round(target)} / ${max} 页`:`${Math.round(target)}%`;
 const pagedEpub=p.currentBook.format==='EPUB' && p.readerMode!=='scroll';
 const position=ready?(max>1?(value-1)/(max-1):0):value/100;
 const edgeInput=React.useRef<HTMLInputElement>(null);
 const edgeDrag=React.useRef<PageDrag|null>(null);
 const draggable=Boolean(pagedEpub && p.readerMode==='double' && rendition && !p.blocked);
 const closeEdgeDrag=(drag:PageDrag)=>{
  if(edgeDrag.current!==drag)return;
  if(drag.frame!==null)cancelAnimationFrame(drag.frame);
  edgeDrag.current=null;
  cancelDraft();
 };
 const scheduleEdgePage=(drag:PageDrag)=>{
  if(drag.running || drag.frame!==null)return;
  drag.frame=requestAnimationFrame(async()=>{
   drag.frame=null;
   if(edgeDrag.current!==drag)return;
   drag.running=true;
   const target=drag.requested;
   try {
    if(rendition.bookPageMap!==drag.map)throw new Error('版面已更新，请重新选择位置');
    if(drag.displayed!==target) {
     const painted=await rendition.previewBookPage(target,()=>edgeDrag.current===drag &&
      rendition.bookPageMap===drag.map && drag.requested===target);
     if(painted)drag.displayed=target;
    }
    if(edgeDrag.current!==drag)return;
    if(drag.released && drag.requested===target) {
     if(drag.displayed!==null)await rendition.finishBookPagePreview();
     closeEdgeDrag(drag);
    }
   } catch(reason) {
    if(edgeDrag.current!==drag)return;
    setError(reason instanceof Error?reason.message:'定位失败，请重试');
    closeEdgeDrag(drag);
   } finally {
    drag.running=false;
    if(edgeDrag.current===drag && (drag.requested!==target || drag.released))scheduleEdgePage(drag);
   }
  });
 };
 const updateEdgePage=(target:number,released=false)=>{
  if(!availableReady)return;
  const drag=edgeDrag.current??={map:rendition.bookPageMap,requested:target,displayed:null,frame:null,running:false,released:false};
  drag.requested=target;
  drag.released=released;
  stageValue(target);
  scheduleEdgePage(drag);
 };
 const releaseEdgePage=React.useRef(updateEdgePage);
 releaseEdgePage.current=updateEdgePage;
 React.useEffect(()=>{
  const input=edgeInput.current;
  if(!draggable || !input)return;
  const commit=()=>releaseEdgePage.current(input.valueAsNumber,true);
  input.addEventListener('change',commit);
  return()=>{
   input.removeEventListener('change',commit);
   const drag=edgeDrag.current;
   if(drag?.frame!=null)cancelAnimationFrame(drag.frame);
   edgeDrag.current=null;
  };
 },[draggable,rendition]);
 const releaseActiveEdgePage=()=>{
  const drag=edgeDrag.current;
  if(drag && !drag.released)updateEdgePage(drag.requested,true);
 };
 return <>{pagedEpub && rendition && !p.blocked && <div
  className={css.pagePosition}
  aria-hidden={draggable?undefined:true}
  data-active={active||draft!==null||busy}
  style={{'--reader-page-position':Math.max(0,Math.min(1,position))} as React.CSSProperties}
 >{draggable?<input type="range" ref={edgeInput} aria-label="书页滚动条" aria-orientation="vertical"
    aria-valuetext={valueText(value)} min={ready?1:0} max={max} step={1} value={value}
    disabled={busy||!availableReady||max<=1} onChange={event=>updateEdgePage(event.currentTarget.valueAsNumber)}
    onPointerUp={releaseActiveEdgePage} onPointerCancel={releaseActiveEdgePage} onBlur={releaseActiveEdgePage}
   />:<span aria-hidden="true"/>}</div>}
 <div ref={root} className={css.readingFooter} hidden={p.blocked} data-active={active||info||draft!==null||busy} onPointerEnter={()=>{hovering.current=true;wake();}} onPointerLeave={()=>{hovering.current=false;wake();}} onFocusCapture={wake} onKeyDown={event=>{if(event.key==='Escape')setInfo(false);}}>
  <div className={css.footerScrubber} onPointerCancel={cancelDraft}>
   {draft!==null&&<div className={css.scrubPreview} role="status">{preview&&<strong>{preview}</strong>}<span>{ready?`第 ${draft} / ${max} 页`:`${Math.round(draft)}% · 页码计算中`}</span></div>}
   <Slider.Root aria-label="阅读位置" ariaValueText={valueText} value={[value]} min={ready?1:0} max={max} step={1} readOnly={!rendition||busy||edgeDrag.current!==null} onValueChange={stageValue} onValueCommit={values=>{void jump(Array.isArray(values)?values[0]:values);}}>
    <Slider.Track><Slider.Range/><Slider.Thumb index={0}/></Slider.Track></Slider.Root>
  </div>
  <div className={css.footerMeta}>
   <Button variant="ghost" size="sm" aria-label="阅读信息" aria-expanded={info} onClick={()=>{setInfo(!info);wake();}}>{ready?`${pageLabel(snapshot.currentPage)} / ${snapshot.totalPage} 页`:`${Math.round(snapshot.percentage)}% · 页码计算中`}</Button>
   <span className={css.chapterRemaining}>{snapshot.left!==null?`本章还剩 ${snapshot.left} 页`:''}</span>
  </div>
  {info&&<section className={css.footerInfo} aria-label="阅读统计"><div className={css.infoHeader}><strong>阅读信息</strong><Button variant="ghost" size="sm" onClick={()=>setInfo(false)}>关闭</Button></div>
   <p>{ready?`第 ${pageLabel(snapshot.currentPage)} / ${snapshot.totalPage} 页`:'页码计算中'}{snapshot.left!==null?` · 本章还剩 ${snapshot.left} 页`:''}</p>
   {words.error?<p>{words.error}</p>:<dl><div><dt>全书字数</dt><dd>{words.total||'统计中…'}</dd></div><div><dt>剩余字数</dt><dd>{words.remaining||'统计中…'}</dd></div><div><dt>本章剩余</dt><dd>{words.chapter||'统计中…'}</dd></div></dl>}
   <small>页数按当前字号与版面计算，双页按单页计数。字数按正文非空白字符统计（含标点，英文按字符）；剩余量从当前可见文字起算。原生 PDF 和图片书不估算字数。</small>
   <Button variant="ghost" size="sm" onClick={event=>{setInfo(false);p.onProgress(event.currentTarget as HTMLButtonElement);}}>跳转页码或章节</Button>
  </section>}
  {error&&<p className={css.footerError} role="alert">{error}</p>}
 </div></>;
}
