import {createHash,randomUUID} from 'node:crypto';
import type {VaultAnnotationStore} from '../annotations/VaultAnnotationStore';
import type {ReaderCenterAnnotation} from '../runtime/ReaderCenterProtocol';
import type {WeReadOfficialClient} from './WeReadOfficialClient';
import {mapBookAnnotations} from './WeReadImportService';

export interface WeReadLibraryBook {key:string;bookId:string;title:string;author:string;cover?:string;readerLink?:string;deepLink?:string;progress?:number;lastReadAt?:number;}
export interface WeReadLibraryCache {version:1;books:WeReadLibraryBook[];albums:WeReadLibraryBook[];articleCount:number;syncedAt:number;}
export interface WeReadNotesPreview {id:string;bookId:string;items:ReaderCenterAnnotation[];expiresAt:number;}
const empty=():WeReadLibraryCache=>({version:1,books:[],albums:[],articleCount:0,syncedAt:0});
const text=(v:unknown,max=500)=>typeof v==='string'?v.trim().slice(0,max):'';
function object(v:unknown):Record<string,unknown>{return v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};}
export function trustedWeReadLink(value:unknown):string|undefined {
 const raw=text(value,3000);try {const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='weread.qq.com'||u.username||u.password||(u.port&&u.port!=='443'))return;return u.href;}catch{return;}
}
export function trustedWeReadDeepLink(value:unknown,id:string):string|undefined{
 const web=trustedWeReadLink(value);if(web)return web;
 try{const u=new URL(text(value,3000));if(u.protocol==='weread:'&&!u.username&&!u.password&&u.searchParams.get('bookId')===id)return u.href;}catch{}return;
}
function cover(value:unknown):string|undefined{const raw=text(value,3000);try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}return;}
const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
type Options={client:Pick<WeReadOfficialClient,'getShelf'|'getProgress'|'getBookmarks'|'getAllReviews'|'getAllNotebooks'>;annotations:Pick<VaultAnnotationStore,'upsert'|'findByIds'>;saveCache:(cache:WeReadLibraryCache)=>Promise<void>;initialCache?:unknown;now?:()=>number;};
export class WeReadLibraryService {
 private cache=empty();private generation=0;private shelfPending:Promise<WeReadLibraryCache>|null=null;
 private notebookBooks=new Map<string,WeReadLibraryBook>();
 private readonly previews=new Map<string,WeReadNotesPreview>();
 private readonly progressTimes=new Map<string,number>();private readonly progressPending=new Map<string,Promise<number|undefined>>();
 private readonly now:()=>number;
 constructor(private readonly options:Options){this.now=options.now??Date.now;const raw=object(options.initialCache);if(raw.version===1&&Array.isArray(raw.books)&&Array.isArray(raw.albums)){this.cache=this.normalize(raw.books,raw.albums,raw.articleCount===1,Number(raw.syncedAt)||0);}}
 snapshot():WeReadLibraryCache{return clone(this.cache);}
 clear():void{this.generation++;this.cache=empty();this.previews.clear();this.notebookBooks.clear();this.progressTimes.clear();this.progressPending.clear();this.shelfPending=null;}
 private normalize(books:unknown[],albums:unknown[],hasArticles:boolean,syncedAt:number):WeReadLibraryCache{
  const unique=(rows:unknown[],kind:'book'|'album')=>{const found=new Map<string,WeReadLibraryBook>();for(const row of rows.slice(0,10000)){const raw=object(row),info=kind==='album'?object(raw.albumInfo??raw):raw;const id=text(kind==='album'?info.albumId??info.bookId:info.bookId,300);if(!id||found.has(id))continue;const item:WeReadLibraryBook={key:`weread:${kind}:${id}`,bookId:id,title:text(info.title??info.name).replace(/[\r\n]/g,' ')||'未命名图书',author:text(info.author??info.authorName).replace(/[\r\n]/g,' '),cover:cover(info.cover),readerLink:kind==='book'?trustedWeReadLink(info.readerLink):undefined,deepLink:trustedWeReadDeepLink(info.deepLink,id),lastReadAt:typeof (info.readUpdateTime??info.lastReadAt)==='number'&&Number.isFinite(info.readUpdateTime??info.lastReadAt)&&Number(info.readUpdateTime??info.lastReadAt)>0?Number(info.readUpdateTime??info.lastReadAt):undefined};if(kind==='book'&&Number.isInteger(info.progress)&&Number(info.progress)>=0&&Number(info.progress)<=100)item.progress=Number(info.progress);found.set(id,item);}return [...found.values()];};
  return {version:1,books:unique(books,'book').sort((a,b)=>(b.lastReadAt??0)-(a.lastReadAt??0)),albums:unique(albums,'album'),articleCount:hasArticles?1:0,syncedAt};
 }
 private book(id:string):WeReadLibraryBook {const book=this.cache.books.find(b=>b.bookId===id)??this.notebookBooks.get(id);if(!book)throw Error('这本书不在已同步的微信读书书架中，请先同步书架。');return book;}
 syncShelf():Promise<WeReadLibraryCache>{if(this.shelfPending)return this.shelfPending;const generation=this.generation;const task=(async()=>{const raw=await this.options.client.getShelf();if(generation!==this.generation)throw Error('连接已变化，请重新同步。');if(!Array.isArray(raw.books)||!Array.isArray(raw.albums))throw Error('微信读书书架返回格式无效，上次缓存保留。');const next=this.normalize(raw.books,raw.albums,!!raw.mp,this.now());await this.options.saveCache(next);if(generation!==this.generation)throw Error('连接已变化，请重新同步。');this.cache=next;this.progressTimes.clear();return this.snapshot();})();this.shelfPending=task;const release=()=>{if(this.shelfPending===task)this.shelfPending=null;};void task.then(release,release);return task;}
 async progress(id:string):Promise<number|undefined>{const book=this.book(id),now=this.now();if(now-(this.progressTimes.get(id)??-Infinity)<30000)return book.progress;const prior=this.progressPending.get(id);if(prior)return prior;const generation=this.generation;const task=(async()=>{const raw=await this.options.client.getProgress(id),record=object(raw.book),value=record.progress;if(generation!==this.generation)throw Error('连接已变化，请重试。');if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>100)throw Error('微信读书阅读进度格式无效。');this.book(id).progress=value;this.progressTimes.set(id,this.now());return value;})();this.progressPending.set(id,task);try{return await task;}finally{if(this.progressPending.get(id)===task)this.progressPending.delete(id);}}
 async notebooks():Promise<{books:WeReadLibraryBook[]}>{const generation=this.generation,rows=await this.options.client.getAllNotebooks();if(generation!==this.generation)throw Error('连接已变化，请重新读取笔记目录。');const books=this.normalize(rows.map(row=>({...row.book,bookId:row.bookId})),[],false,this.now()).books;this.notebookBooks=new Map(books.map(book=>[book.bookId,book]));return {books:clone(books)};}
 async previewNotes(id:string):Promise<WeReadNotesPreview>{const book=this.book(id),generation=this.generation;const [marks,reviews]=await Promise.all([this.options.client.getBookmarks(id),this.options.client.getAllReviews(id)]);if(generation!==this.generation)throw Error('连接已变化，请重新预览。');if(!Array.isArray(marks.updated)||!Array.isArray(reviews))throw Error('微信读书笔记返回格式无效。');const notebook={bookId:id,book:{bookId:id,title:book.title,author:book.author},reviewCount:reviews.length,noteCount:marks.updated.length,bookmarkCount:0,sort:0};const mapped=mapBookAnnotations(notebook,marks,reviews).filter(item=>item.remoteId&&(item.annotation.quote||item.annotation.note));const seen=new Set<string>();const items:ReaderCenterAnnotation[]=[];const legacy=await this.options.annotations.findByIds(mapped.slice(0,10000).map(item=>item.annotation.id));const bookmarkIds=new Set(marks.updated.map(mark=>mark.bookmarkId));
  for(const item of mapped.slice(0,10000)){const kind=bookmarkIds.has(item.remoteId)?'highlight':'review';const identity=`${id}:${kind}:${item.remoteId}`;if(seen.has(identity))continue;seen.add(identity);const old=legacy.annotations.find(note=>note.id===item.annotation.id&&note.bookKey===item.annotation.bookKey);items.push({...item.annotation,chapter:item.annotation.chapter.replace(/[\r\n]/g,' '),id:old?item.annotation.id:`weread-${createHash('sha256').update(identity).digest('hex').slice(0,32)}`,sourceUrl:book.readerLink||book.deepLink||''});}
  if(generation!==this.generation)throw Error('连接已变化，请重新预览。');for(const [key,value]of this.previews)if(value.expiresAt<this.now()||value.bookId===id)this.previews.delete(key);if(this.previews.size>=10)this.previews.delete(this.previews.keys().next().value!);const preview={id:randomUUID(),bookId:id,items,expiresAt:this.now()+600000};this.previews.set(preview.id,preview);return clone(preview);
 }
 async importNotes(previewId:string):Promise<{bookId:string;annotations:number}>{const preview=this.previews.get(previewId);if(!preview||preview.expiresAt<this.now())throw Error('预览已过期或连接已断开，请重新预览后导入。');this.book(preview.bookId);const generation=this.generation;for(const item of preview.items){if(generation!==this.generation)throw Error('连接已变化，导入已停止。');await this.options.annotations.upsert(item);}return {bookId:preview.bookId,annotations:preview.items.length};}
 coverUrl(id:string):string|undefined{return this.book(id).cover;}
 link(id:string):{href:string;kind:'reader'|'detail'}|undefined{const book=this.book(id);return book.readerLink?{href:book.readerLink,kind:'reader'}:book.deepLink?{href:book.deepLink,kind:'detail'}:undefined;}
}
