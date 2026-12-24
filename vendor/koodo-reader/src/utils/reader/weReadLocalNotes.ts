import CryptoJS from 'crypto-js';
import {isAnnotationDeleted} from './readerStateSync';
import DatabaseService from '../storage/databaseService';
import {requestWeRead} from '../../reader-ui/weread/weReadBridge';
import {postAnnotationUpsert} from './readerCenterAnnotationBridge';
export interface RemoteNote {id:string;quote:string;note:string;chapter:string;createdAt:number;}
export interface LocalLink {localMd5:string;bookId:string;}
export function weReadMarker(note:any):any {try{return JSON.parse(note.range||'{}').readerOsWeRead||null;}catch{return null;}}
export async function projectWeReadNote(remote:RemoteNote,book:any,bookId:string,existing:any,search:(quote:string)=>Promise<any[]>){
 const previous=weReadMarker(existing||{}),quote=remote.quote.trim();let cfi:any=null;
 if(quote.length>=8){
  if(existing?.text===quote&&previous&&!previous.pending&&existing?.cfi){try{cfi=JSON.parse(existing.cfi);}catch{}}
  if(!cfi){const results=await search(quote);const matches=results.map(r=>{try{return JSON.parse(r.cfi);}catch{return null;}}).filter(p=>p&&typeof p.text==='string'&&p.text.includes(quote));if(matches.length===1&&matches[0].text.split(quote).length===2)cfi={...matches[0],text:quote,keyword:quote};}
 }
 const local=existing?.notes||'',oldLength=previous?.remoteNoteLength||0;
 const prefixMatches=previous?.remoteNoteHash===CryptoJS.SHA256(local.slice(0,oldLength)).toString();
 // Replace only the previous cloud prefix, retaining the separately edited local tail.
 const addition=prefixMatches&&local.length===oldLength?'':prefixMatches&&local.slice(oldLength,oldLength+2)==='\n\n'?local.slice(oldLength+2):local;
 const notes=[remote.note,addition].filter(Boolean).join('\n\n'),date=new Date(remote.createdAt),validDate=Number.isFinite(date.getTime())?date:new Date();
 return {key:`weread-local-${book.md5}-${remote.id}`,bookKey:book.key,date:{year:validDate.getFullYear(),month:validDate.getMonth()+1,day:validDate.getDate()},chapter:cfi?.chapterTitle||remote.chapter||'全书想法',chapterIndex:Number.isInteger(cfi?.chapterDocIndex)?cfi.chapterDocIndex:0,text:quote,notes,cfi:JSON.stringify(cfi||{readerOsWeReadPending:true}),range:JSON.stringify({readerOsWeRead:{bookId,remoteId:remote.id,remoteNoteHash:CryptoJS.SHA256(remote.note).toString(),remoteNoteLength:remote.note.length,pending:!cfi}}),percentage:String(cfi?.percentage||0),color:existing?.color||'handdrawn-#E34A4A',tag:[...new Set([...(existing?.tag||[]).filter((t:string)=>t!=='微信读书/待定位'),'微信读书',...(!cfi?['微信读书/待定位']:[])])]};
}
export async function localEpubBooks(){return (await DatabaseService.getAllRecords('books')).filter(b=>b.format==='EPUB'&&/^[a-f0-9]{32}$/.test(b.md5||''));}
const pending=new Map<string,Promise<{updated:number;unlocated:number}>>();
export function syncLocalWeRead(book:any,rendition:any,isCurrent:()=>boolean=()=>true,request=requestWeRead):Promise<{updated:number;unlocated:number}>{
 if(book?.format!=='EPUB'||!book.md5)return Promise.resolve({updated:0,unlocated:0});
 const active=pending.get(book.md5);
 if(active)return rendition?.doSearch ? active.then(()=>isCurrent()?syncLocalWeRead(book,rendition,isCurrent,request):{updated:0,unlocated:0}) : active;
 const task=(async()=>{
  const {links}=await request({action:'localLinks'});const link=(links as LocalLink[]).find(l=>l.localMd5===book.md5);if(!link)return {updated:0,unlocated:0};
  const snapshot=await request({action:'syncLocalNotes',localMd5:book.md5});
  if(snapshot.bookId!==link.bookId||!Array.isArray(snapshot.items)||snapshot.items.length>10000)throw Error('微信读书笔记返回异常，已保留本地笔记。');
  const current=await request({action:'localLinks'});if(!current.links.some((l:LocalLink)=>l.localMd5===book.md5&&l.bookId===link.bookId))throw Error('图书关联已变化，请重新同步。');
  if(!isCurrent())return {updated:0,unlocated:0};
  const records=await DatabaseService.getAllRecords('notes');let updated=0,unlocated=0;
  for(const remote of snapshot.items as RemoteNote[]){
   if(!isCurrent())break;
   if(!remote||typeof remote.id!=='string'||remote.id.length>100||typeof remote.quote!=='string'||remote.quote.length>20000||typeof remote.note!=='string'||remote.note.length>50000)throw Error('微信读书笔记格式异常，已停止同步。');
   const key=`weread-local-${book.md5}-${remote.id}`,old=records.find(n=>n.key===key);
   if(isAnnotationDeleted(book.md5,key))continue;
   if(old&&old.bookKey!==book.key)throw Error('笔记标识冲突，已停止同步。');
   let next=await projectWeReadNote(remote,book,link.bookId,old,q=>rendition?.doSearch ? rendition.doSearch(q) : Promise.resolve([]));
   const latest=await DatabaseService.getRecord(key,'notes');
   if(isAnnotationDeleted(book.md5,key))continue;
   if(JSON.stringify(latest||undefined)!==JSON.stringify(old||undefined))next=await projectWeReadNote(remote,book,link.bookId,latest,async()=>weReadMarker(next).pending?[]:[{cfi:next.cfi}]);
   if(!isCurrent())break;
   if(next.notes.length>50000||next.cfi.length>20000||next.range.length>20000)throw Error('笔记内容超过同步长度限制，已保留本地内容，请缩短补充后重试。');
   if(weReadMarker(next).pending)unlocated++;
   if(JSON.stringify(old)===JSON.stringify(next))continue;
   await (latest?DatabaseService.updateRecord(next,'notes'):DatabaseService.saveRecord(next,'notes'));
   postAnnotationUpsert(next,book);updated++;
  }
  if(updated)window.dispatchEvent(new CustomEvent('reader-center:annotations-updated',{detail:{bookKey:book.key,source:'weread'}}));
  return {updated,unlocated};
 })();pending.set(book.md5,task);void task.finally(()=>{if(pending.get(book.md5)===task)pending.delete(book.md5);}).catch(()=>{});return task;
}
