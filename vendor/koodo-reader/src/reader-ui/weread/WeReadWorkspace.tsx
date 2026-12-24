import {localEpubBooks,LocalLink,syncLocalWeRead} from '../../utils/reader/weReadLocalNotes';
import React from 'react';
import {matchWeReadBooks} from '../../utils/reader/weReadBookMatching';
import {Button,Input} from '../primitives/Controls';
import {Menu} from '../overlays/Menu';
import {Popover} from '../overlays/Popover';
import {ReaderIcon} from '../primitives/ReaderIcon';
import {requestWeRead,WeReadBook,WeReadCommand,WeReadStatus,WeReadPreview} from './weReadBridge';
import css from './WeReadWorkspace.module.css';
import shelf from '../library/ShelfPresentation.module.css';
const MIN_COVER_SIZE = 80;
const MAX_COVER_SIZE = 240;
const DEFAULT_COVER_SIZE = 128;
const COVER_SIZE_KEY = 'reader-center:weread-cover-size';
type Request=(command:WeReadCommand,signal?:AbortSignal)=>Promise<any>;
const initial:WeReadStatus={enabled:false,configured:false,cache:{books:[],albums:[],articleCount:0,syncedAt:0}};
function Cover({book,request,compact=false}:{book:WeReadBook;request:Request;compact?:boolean}){
 const ref=React.useRef<HTMLDivElement>(null),[src,setSrc]=React.useState('');
 React.useEffect(()=>{const controller=new AbortController();let observer:IntersectionObserver|undefined;let started=false;
  const load=()=>{if(started||!book.cover)return;started=true;request({action:'cover',bookId:book.bookId},controller.signal).then(result=>{if(!controller.signal.aborted&&typeof result?.dataUrl==='string'&&/^data:image\/(?:jpeg|png|webp|gif);base64,/.test(result.dataUrl))setSrc(result.dataUrl);},()=>{});};
  if(typeof IntersectionObserver==='function'&&ref.current){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();load();}},{rootMargin:'120px'});observer.observe(ref.current);}else load();
  return()=>{observer?.disconnect();controller.abort();};
 },[book.key,book.cover,book.bookId,request]);
 return <div ref={ref} className={css.cover}>{src?<img src={src} alt=""/>:<><ReaderIcon name="book"/>{!compact&&<span>{book.title}</span>}</>}</div>;
}
export function WeReadWorkspace({request=requestWeRead}:{request?:Request}){
 const [localBooks,setLocalBooks]=React.useState<any[]>([]),[links,setLinks]=React.useState<LocalLink[]>([]),[localMd5,setLocalMd5]=React.useState('');
 React.useEffect(()=>{let live=true;localEpubBooks().then(books=>{if(live)setLocalBooks(books);},()=>{});request({action:'localLinks'}).then(r=>{if(live&&Array.isArray(r?.links))setLinks(r.links);},()=>{});return()=>{live=false;};},[request]);
 const [notebooks,setNotebooks]=React.useState<WeReadBook[]>([]);
 const [statusLoaded,setStatusLoaded]=React.useState(false);
 const [coverSize,setCoverSize]=React.useState(() => {
  try {
   const saved = Number(localStorage.getItem(COVER_SIZE_KEY));
   return saved >= MIN_COVER_SIZE && saved <= MAX_COVER_SIZE ? saved : DEFAULT_COVER_SIZE;
  } catch {
   return DEFAULT_COVER_SIZE;
  }
 });
 const [shelfSynced,setShelfSynced]=React.useState(false);
 React.useEffect(() => {
  if (!shelfSynced) return;
  const timer = window.setTimeout(() => setShelfSynced(false), 3000);
  return () => window.clearTimeout(timer);
 }, [shelfSynced]);
 const [status,setStatus]=React.useState<WeReadStatus>(initial),[tab,setTab]=React.useState<'books'|'notes'>('books'),[query,setQuery]=React.useState(''),[selected,setSelected]=React.useState(''),[preview,setPreview]=React.useState<WeReadPreview|null>(null),[busy,setBusy]=React.useState(''),[message,setMessage]=React.useState(''),[error,setError]=React.useState('');
 React.useEffect(()=>{setLocalMd5(links.find(l=>l.bookId===selected)?.localMd5||'');},[selected,links]);
 const lifetime=React.useRef<AbortController|null>(null);
 const workspaceRef=React.useRef<HTMLElement>(null);
 React.useEffect(()=>{let pending=0;const report=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(()=>{const rect=workspaceRef.current?.getBoundingClientRect();if(!rect||rect.width<1||rect.height<1)return;void request({action:'inlineLayout',bounds:{left:Math.max(0,rect.left),top:Math.max(0,rect.top),width:rect.width,height:rect.height,viewportWidth:window.innerWidth,viewportHeight:window.innerHeight}}).catch(()=>{});});};const observer=typeof ResizeObserver==='function'?new ResizeObserver(report):null;if(workspaceRef.current)observer?.observe(workspaceRef.current);window.addEventListener('resize',report);report();return()=>{cancelAnimationFrame(pending);observer?.disconnect();window.removeEventListener('resize',report);void request({action:'inlineClose'}).catch(()=>{});};},[request]);
 React.useEffect(()=>{const controller=new AbortController();lifetime.current=controller;let sequence=0;
  const load=()=>{const current=++sequence;request({action:'status'},controller.signal).then(value=>{if(!controller.signal.aborted&&current===sequence){setStatus(value);setStatusLoaded(true);}},e=>{if(!controller.signal.aborted&&current===sequence){setError(e.message);setStatusLoaded(true);}});};
  load();window.addEventListener('focus',load);return()=>{controller.abort();window.removeEventListener('focus',load);};},[request]);
 const syncNotebookLinks = async (books:WeReadBook[], signal?:AbortSignal) => {
  const [catalog, current] = await Promise.all([
   localEpubBooks(),
   request({action:'localLinks'},signal),
  ]);
  const existing:LocalLink[] = current.links;
  const syncedIds = new Set(books.map(book => book.bookId));
  const localById = new Map<string, (typeof catalog)[number]>(catalog.map(book => [book.md5, book]));
  const next = [...existing];
  let linked = 0, updated = 0, failed = 0;
  for (const candidate of matchWeReadBooks(books,catalog,existing)) {
   if (signal?.aborted) return;
   try {
    const response = await request({action:'autoLinkLocalBook',...candidate},signal);
    if (response.linked) {
     next.push(candidate);
     linked++;
    }
   } catch {
    failed++;
   }
  }
  if (signal?.aborted) return;
  setLinks(next);
  for (const link of next) {
   if (signal?.aborted) return;
   const book = localById.get(link.localMd5);
   if (!book || !syncedIds.has(link.bookId)) continue;
   try {
    const result = await syncLocalWeRead(book,undefined,()=>!signal?.aborted,request);
    updated += result.updated;
   } catch {
    failed++;
   }
  }
  if (signal?.aborted) return;
  const matched = new Set(next.filter(link=>localById.has(link.localMd5)).map(link=>link.bookId));
  const unmatched = books.filter(book=>!matched.has(book.bookId)).length;
  setMessage(`已同步 ${books.length} 本书的笔记目录 · 新关联 ${linked} 本 · 更新本地笔记 ${updated} 条${unmatched?` · ${unmatched} 本未找到唯一匹配`:''}${failed?` · ${failed} 项失败，可再次同步`:''}。`);
 };
 const run=async(command:WeReadCommand)=>{if(busy)return;if(command.action==='syncShelf')setShelfSynced(false);setBusy(command.action);setError('');setMessage('');try{const value=await request(command,lifetime.current?.signal);if(lifetime.current?.signal.aborted)return;if(command.action==='syncShelf'||command.action==='disconnect'){setStatus(value);setPreview(null);if(command.action==='disconnect'){setSelected('');setNotebooks([]);}if(command.action==='syncShelf')setShelfSynced(true);else setMessage('已断开连接。');}
  else if(command.action==='linkLocalBook'){setLinks(old=>[...old.filter(l=>l.localMd5!==command.localMd5),...(command.bookId?[{localMd5:command.localMd5!,bookId:command.bookId}]:[])]);setMessage(command.bookId?'已关联。打开对应的本地 EPUB，即可同步笔记和恢复划线。':'已取消关联，已有笔记保留。');}
  else if(command.action==='notebooks'){setNotebooks(value.books);setPreview(null);await syncNotebookLinks(value.books,lifetime.current?.signal);}
  else if(command.action==='previewNotes'){setPreview(value);setMessage(value.items.length?`已读取 ${value.items.length} 条摘录与想法，尚未写入 Obsidian。`:'这本书暂无可导出的个人划线或想法。');}
  else if(command.action==='importNotes')setMessage(`已将 ${value.annotations} 条摘录与想法更新到 Obsidian。`);
  else if(command.action==='progress')setStatus(old=>({...old,cache:{...old.cache,books:old.cache.books.map(book=>book.bookId===command.bookId?{...book,progress:value.progress}:book)}}));
  else if(value?.message)setMessage(value.message);return value;
 }catch(e){if(!lifetime.current?.signal.aborted)setError(e instanceof Error?e.message:'操作失败，请重试。');}finally{if(!lifetime.current?.signal.aborted)setBusy('');}};
 const noteBooks=[...status.cache.books,...notebooks.filter(book=>!status.cache.books.some(item=>item.bookId===book.bookId))];
 const books=status.cache.books.filter(book=>`${book.title} ${book.author}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())),current=noteBooks.find(book=>book.bookId===selected);
 const resumeBook = query.trim() ? undefined : status.cache.books.find(book =>
  typeof book.lastReadAt === 'number' && book.lastReadAt > 0 && book.progress !== 100 && Boolean(book.readerLink || book.deepLink)
 );
 const openBook = (bookId:string) => {
  setSelected(bookId);
  void run({action:'openBook', bookId});
 };
 const notes=(id:string)=>{setSelected(id);setPreview(null);setTab('notes');void run({action:'previewNotes',bookId:id});};
 React.useEffect(()=>{const receive=(event:MessageEvent)=>{if(event.source!==window.parent||event.data?.type!=='reader-center:weread-show-notes'||!status.cache.books.some(book=>book.bookId===event.data.bookId))return;notes(event.data.bookId);};window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[request,status.cache.books,busy]);
 return <section ref={workspaceRef} className={css.workspace} aria-label="微信读书来源" style={{'--weread-cover-size':`${coverSize}px`} as React.CSSProperties}>
 <header className={css.header}>
  <h1>微信读书</h1>
  <div className={css.tabs} role="group" aria-label="微信读书内容">
   <Button aria-pressed={tab==='books'} variant="ghost" tone="neutral" onClick={()=>setTab('books')}>书架</Button>
   <Button aria-pressed={tab==='notes'} variant="ghost" tone="neutral" onClick={()=>setTab('notes')}>笔记</Button>
  </div>
  {tab==='books'&&<Input className={css.search} type="search" startAdornment={<ReaderIcon name="search"/>} value={query} aria-label="搜索微信读书" placeholder="搜索书名或作者" onChange={e=>setQuery(e.currentTarget.value)}/>}
  <div className={css.actions}>
   {tab==='books'&&status.cache.books.length>0&&(
    <Popover
     label="封面大小"
     trigger={<Button size="sm" variant="ghost" tone="neutral" aria-label="调整封面大小"><ReaderIcon name="grid"/></Button>}
    >
     <input
      className={css.coverSize}
      type="range"
      min={MIN_COVER_SIZE}
      max={MAX_COVER_SIZE}
      step={8}
      value={coverSize}
      aria-label="封面大小"
      aria-valuetext={`${coverSize} 像素`}
      onChange={event => {
       const size = event.currentTarget.valueAsNumber;
       setCoverSize(size);
       try { localStorage.setItem(COVER_SIZE_KEY, String(size)); } catch { /* Resizing remains available for this session. */ }
      }}
     />
    </Popover>
   )}
   {status.enabled&&status.configured&&status.cache.syncedAt>0&&(
    <Button
     size="sm" variant="ghost" tone="neutral" disabled={!!busy}
     aria-label="同步书架" aria-busy={busy==='syncShelf'}
     title={busy==='syncShelf'?'正在同步书架':shelfSynced?'书架已同步':'同步书架'}
     onClick={()=>void run({action:'syncShelf'})}
    >
     <ReaderIcon name={shelfSynced?'check':'refresh'}/>
    </Button>
   )}
   <span role="status" className={css.syncStatus}>
    {busy==='syncShelf'?'正在同步书架':shelfSynced?'微信读书书架已更新':''}
   </span>
   <Menu
    trigger={<Button size="sm" variant="ghost" tone="neutral" aria-label="微信读书更多操作" title="更多操作"><ReaderIcon name="more"/></Button>}
    actions={[
     {id:'official',label:'打开官方书架',disabled:!!busy,onSelect:()=>void run({action:'openShelf'})},
     {id:'settings',label:'微信读书设置',disabled:!!busy,onSelect:()=>void run({action:'settings'})},
    ]}
   />
  </div>
 </header>
 {error&&<div className={css.feedback} role="alert">{error}</div>}{message&&<p className={css.feedback} role="status">{message}</p>}
 <div className={css.scroll}>
 {!statusLoaded&&<p className={css.empty} role="status">正在读取微信读书…</p>}
 {statusLoaded&&!status.cache.syncedAt&&<div className={css.empty}><ReaderIcon name="book"/><h2>{status.enabled&&status.configured?'同步你的微信读书书架':'把微信读书带进你的书架'}</h2><p>{status.enabled&&status.configured?'连接已就绪，同步后可查看图书与个人笔记。':'连接微信读书，查看书架与个人笔记。'}</p><Button variant="solid" disabled={!!busy} onClick={()=>void run({action:status.enabled&&status.configured?'syncShelf':'settings'})}>{status.enabled&&status.configured?(busy==='syncShelf'?'同步中…':'同步书架'):'连接微信读书'}</Button></div>}
 {status.cache.syncedAt>0&&tab==='books'&&<>
 {resumeBook&&(
  <button className={css.resume} disabled={!!busy} onClick={()=>openBook(resumeBook.bookId)} aria-label={`继续阅读：${resumeBook.title}`}>
   <Cover book={resumeBook} request={request} compact/>
   <span className={css.resumeCopy}>
    <span className={css.resumeLabel}>继续阅读</span>
    <strong title={resumeBook.title}>{resumeBook.title}</strong>
    {resumeBook.progress!==undefined&&<span className={css.resumeProgress}>已读 {resumeBook.progress}%</span>}
   </span>
   <ReaderIcon name="next"/>
  </button>
 )}
 <p className={css.summary}>{status.cache.books.length} 本电子书 · {status.cache.albums.length} 个有声书{status.cache.articleCount?' · 1 个文章收藏入口':''}</p>{books.length?<div className={`${css.grid} ${shelf.grid}`}>{books.map(book => (
   <article key={book.key} className={css.card}>
     <button
       className={css.bookButton}
       onClick={() => openBook(book.bookId)}
       disabled={!!busy}
       aria-label={`打开阅读：${book.title}`}
     >
       <Cover book={book} request={request}/>
       <h2 className={shelf.title} title={book.title}>{book.title}</h2>
       <p className={shelf.author} title={book.author}>{book.author||'作者信息未提供'}</p>
     </button>
     <div className={css.cardActions}>
       <span className={css.bookProgress} role="status">
         {book.progress===undefined ? '' : `已读 ${book.progress}%`}
       </span>
       <Menu
         trigger={
           <Button
             size="sm"
             variant="ghost"
             tone="neutral"
             className={css.cardMenu}
             disabled={!!busy}
             aria-label={`更多操作：${book.title}`}
             title="更多操作"
           >
             <ReaderIcon name="more"/>
           </Button>
         }
         actions={[
           {
             id:'progress',
             label:'查看进度',
             onSelect:() => void run({action:'progress', bookId:book.bookId}),
           },
           {id:'notes', label:'查看笔记', onSelect:() => notes(book.bookId)},
           {
             id:'browser',
             label:'在浏览器打开',
             disabled:!(book.readerLink||book.deepLink),
             onSelect:() => void run({action:'openBookBrowser', bookId:book.bookId}),
           },
         ]}
       />
     </div>
   </article>
 ))}</div>:<p className={css.empty}>没有符合搜索条件的电子书。</p>}
 {status.cache.albums.length>0&&<section className={css.albums}><h2>有声书</h2><p>这些是专辑条目；当前不在 Reader OS 中提供音频播放。</p><ul>{status.cache.albums.map(album=><li key={album.key}><ReaderIcon name="headphones"/><div><strong>{album.title}</strong><p>{album.author}</p></div></li>)}</ul></section>}</>}
 {status.cache.syncedAt>0&&tab==='notes'&&<section className={css.notes}><div className={css.notesTools}><Button disabled={!!busy} onClick={()=>void run({action:'notebooks'})}>{busy==='notebooks'?'同步中…':'同步笔记'}</Button><label>来源图书<select value={selected} disabled={!!busy} onChange={e=>{setSelected(e.target.value);setPreview(null);setMessage('');}}><option value="">选择一本书</option>{noteBooks.map(book=><option key={book.key} value={book.bookId}>{book.title}</option>)}</select></label><Button disabled={!current||!!busy} onClick={()=>void run({action:'previewNotes',bookId:selected})}>{busy==='previewNotes'?'读取中…':'预览最新笔记'}</Button></div>{current&&<h2>{current.title}</h2>}{current&&<div className={css.notesTools}><label>关联本地 EPUB<select aria-label="关联本地 EPUB" value={localMd5} disabled={!!busy} onChange={e=>setLocalMd5(e.target.value)}><option value="">选择本地图书</option>{localBooks.map(b=><option key={b.md5} value={b.md5}>{b.name} · {b.author||'作者未知'}</option>)}</select></label><Button disabled={!localMd5||!!busy} onClick={()=>void run({action:'linkLocalBook',bookId:selected,localMd5})}>确认关联</Button>{links.some(l=>l.bookId===selected)&&<Button variant="ghost" disabled={!!busy} onClick={()=>void run({action:'linkLocalBook',bookId:'',localMd5:links.find(l=>l.bookId===selected)!.localMd5})}>取消关联</Button>}<p className={css.hint}>打开本地 EPUB 时，原文唯一匹配的摘录会恢复为正文划线。</p></div>}{!preview&&<p className={css.hint}>同步时会自动关联能够唯一匹配的本地 EPUB 并写入笔记。其他书籍仍可单独预览和导入。</p>}{preview&&<><div className={css.previewBar}><p>{preview.items.length} 条摘录与想法 · 尚未自动写入</p><Button variant="solid" disabled={!!busy||!preview.items.length} onClick={()=>void run({action:'importNotes',previewId:preview.id})}>{busy==='importNotes'?'导入中…':`导入这 ${preview.items.length} 条到 Obsidian`}</Button></div><div>{preview.items.map(item=><article className={css.note} key={item.id}><p className={css.noteMeta}>{item.chapter} · {new Date(item.createdAt).toLocaleDateString()}</p>{item.quote&&<blockquote>{item.quote}</blockquote>}{item.note&&<div><strong>我的想法</strong><p>{item.note}</p></div>}</article>)}</div></>}</section>}
 </div></section>;
}
