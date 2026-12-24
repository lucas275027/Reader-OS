import CryptoJS from 'crypto-js';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
import DatabaseService from '../storage/databaseService';
import {readVaultExcludedHashes,excludeVaultBook,allowVaultBook,SYNCED_PURGED_KEYS,readSyncedPurgedKeys} from './vaultBookExclusions';
import {readPlan,PLAN_CHANGED} from '../../reader-ui/planning/readingPlan';
import {encodePlan,decodePlan,validStateValue,validStateRevision,resolveBookState,latestState,md5Pattern,StateSnapshot} from './readerStateModel';
const OUTBOX='reader-os:state-outbox:v1',CACHE='reader-os:state-heads:v1',PLAN_KEY='reader-os:reading-plan:v1',RAW_PLAN='reader-os:pending-local-plan:v1';
export const STATE_STATUS='reader-os:state-sync-status';
interface Pending {entity:string;value:any;expectedHeads:string[];token:string;blocked?:boolean;}
let lastStatus:{text:string;error:boolean}|null=null;
let started=false,ready=false,running:Promise<void>|null=null,timer:ReturnType<typeof setTimeout>|null=null,sequence=0;
export function readStateOutbox():Record<string,Pending>{const raw=localStorage.getItem(OUTBOX);if(!raw)return {};if(raw.length>3000000)throw Error('待同步状态过大');const list=JSON.parse(raw);if(!list||typeof list!=='object'||Array.isArray(list)||Object.entries(list).some(([entity,p]:any)=>p?.entity!==entity||!validStateValue(entity,p.value)||!Array.isArray(p.expectedHeads)||p.expectedHeads.length>100||p.expectedHeads.some((h:any)=>typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h))||typeof p.token!=='string'))throw Error('待同步记录损坏，已暂停同步');return list;}
function cache():Record<string,StateSnapshot>{const raw=localStorage.getItem(CACHE);if(!raw)return {};if(raw.length>10000000)throw Error('本机阅读同步缓存过大');const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([k,s]:any)=>s?.entity!==k||!Array.isArray(s.heads)||s.heads.some((h:any)=>!validStateRevision(h)||h.entity!==k)))throw Error('本机阅读同步缓存损坏');return value;}
export function getReaderStateStatus(){if(lastStatus)return lastStatus;try{if(Object.keys(readStateOutbox()).length||localStorage.getItem(RAW_PLAN)||localStorage.getItem('reader-os:pending-annotations:v1')&&localStorage.getItem('reader-os:pending-annotations:v1')!=='{}')return {text:'本机修改等待写入 Vault',error:false};}catch{return {text:'本机同步记录读取失败，已暂停同步',error:true};}return null;}
export function stateSyncStatus(text:string,error=false){lastStatus={text,error};window.dispatchEvent(new CustomEvent(STATE_STATUS,{detail:{text,error}}));}
function schedule(){if(!started||window.parent===window)return;if(timer)clearTimeout(timer);timer=setTimeout(()=>{timer=null;void flushReaderState();},500);}
export function queueState(entity:string,value:any,expectedHeads?:string[]){
 if(!validStateValue(entity,value))throw Error('阅读同步状态无效');
 const pending=readStateOutbox(),known=cache()[entity]?.heads||[];
 pending[entity]={entity,value,expectedHeads:expectedHeads||known.map(h=>h.revision),token:Date.now()+'-'+ ++sequence};
 localStorage.setItem(OUTBOX,JSON.stringify(pending));stateSyncStatus(window.parent===window?'已保存到本机（独立预览）':'本机已保存，等待写入 Vault');schedule();
}
export async function queueBookState(book:{md5?:string},state:'active'|'trash'|'purged'){
 if(!book.md5||!md5Pattern.test(book.md5)){if(window.parent!==window)throw Error('图书缺少文件指纹，删除状态无法同步；请先完成图书导入');return;}
 queueState('book:'+book.md5,{state});
}
function sameValue(a:any,b:any):boolean {if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>sameValue(a[k],b[k]));}
function requestSave(p:Pending):Promise<any>{return new Promise((resolve,reject)=>{
 const requestId='state-'+Date.now()+'-'+ ++sequence,parent=window.parent;
 const cleanup=()=>{clearTimeout(timeout);window.removeEventListener('message',listener);};
 const listener=(e:MessageEvent)=>{if(e.source!==parent||e.data?.type!=='reader-center:reader-state-result'||e.data.requestId!==requestId)return;cleanup();if(e.data.error)reject(Error(String(e.data.error)));else if(validStateRevision(e.data.record)&&e.data.record.entity===p.entity&&sameValue(e.data.record.value,p.value))resolve(e.data.record);else reject(Error('阅读状态同步确认无效'));};
 const timeout=setTimeout(()=>{cleanup();reject(Error('阅读状态写入超时，本机修改已保留，稍后自动重试'));},30000);
 window.addEventListener('message',listener);try{parent.postMessage({type:'reader-center:reader-state-save',requestId,entity:p.entity,expectedHeads:p.expectedHeads,value:p.value},'*');}catch(e){cleanup();reject(e);}
 });}
export function flushReaderState():Promise<void>{
 if(!ready||window.parent===window)return Promise.resolve();if(running)return running;
 running=(async()=>{
  let wrote=false;try{for(const entity of Object.keys(readStateOutbox())){
   const sent=readStateOutbox()[entity];if(!sent||sent.blocked)continue;let record;try{record=await requestSave(sent);}catch(e){if(e instanceof Error&&e.message.includes('另一设备已更新')){const pending=readStateOutbox();if(pending[entity]?.token===sent.token){pending[entity].blocked=true;localStorage.setItem(OUTBOX,JSON.stringify(pending));}}throw e;}wrote=true;const pending=readStateOutbox(),known=cache();known[entity]={entity,heads:[record]};localStorage.setItem(CACHE,JSON.stringify(known));
   if(entity==='plan'&&localStorage.getItem(RAW_PLAN)){const raw=JSON.parse(localStorage.getItem(RAW_PLAN)!);if(JSON.stringify(raw.expectedHeads)===JSON.stringify(sent.expectedHeads)){raw.expectedHeads=[record.revision];localStorage.setItem(RAW_PLAN,JSON.stringify(raw));}}
   if(pending[entity]?.token===sent.token)delete pending[entity];else if(pending[entity])pending[entity].expectedHeads=[record.revision];
   localStorage.setItem(OUTBOX,JSON.stringify(pending));
  }if(wrote&&!Object.keys(readStateOutbox()).length)stateSyncStatus('已写入 Vault，等待网盘同步到其他设备');}
  catch(e){stateSyncStatus(e instanceof Error?e.message:'阅读状态同步失败，本机修改已保留',true);}
 })().finally(()=>{running=null;if(Object.values(readStateOutbox()).some(p=>!p.blocked)&&started&&window.parent!==window)timer=setTimeout(()=>{void flushReaderState();},10000);});return running;
}
export async function applyReaderStates(states:StateSnapshot[],phase:'before'|'after'){
 if(!Array.isArray(states)||states.length>10000||states.some(s=>!s||!Array.isArray(s.heads)||!s.heads.length||s.heads.length>100||s.heads.some(h=>!validStateRevision(h)||h.entity!==s.entity)))throw Error('阅读同步状态校验失败');
 const known=cache();for(const s of states){const previous=known[s.entity];const history=s.revisions||s.heads.flatMap(h=>[h.revision,...h.parents]);if(!previous||previous.heads.every(h=>history.includes(h.revision)))known[s.entity]=s;}localStorage.setItem(CACHE,JSON.stringify(known));
 states=Object.values(known);
 const books=await DatabaseService.getAllRecords('books');let migrationError='';try{convertPendingPlan(books);}catch(e){migrationError=e instanceof Error?e.message:'本机计划尚未同步';}if(phase==='after')await migrateLocalAnnotations(books,known);const pending=readStateOutbox();let conflict=false;
 for(const s of states){
  if(pending[s.entity]||(s.entity==='plan'&&localStorage.getItem(RAW_PLAN)))continue;
  if(s.entity==='plan'){
   if(phase==='after'){const local=decodePlan(latestState(s.heads).value,books),text=JSON.stringify(local);if(localStorage.getItem(PLAN_KEY)!==text){localStorage.setItem(PLAN_KEY,text);window.dispatchEvent(new CustomEvent(PLAN_CHANGED,{detail:{remote:true}}));}if(s.heads.length>1)conflict=true;}
  }else if(s.entity.startsWith('annotation:')){
   if(phase==='after'){await applyAnnotationState(s,books);if(s.heads.length>1)conflict=true;}
  }else if(!s.entity.startsWith('weread-link:')){
   const hash=s.entity.slice(5),state=resolveBookState(s.heads);
   if(state==='purged')excludeVaultBook(ConfigService,hash);else allowVaultBook(ConfigService,hash);
   for(const b of books.filter(b=>b.md5===hash)){
    if(state==='active')ConfigService.deleteListConfig(b.key,'deletedBooks');else{ConfigService.setListConfig(b.key,'deletedBooks');ConfigService.deleteListConfig(b.key,'favoriteBooks');}
   }
  }
 }
 // Only unsynchronized legacy records are candidates; a shared restore must not be undone by an old local snapshot.
 for(const hash of readVaultExcludedHashes(ConfigService))if(!known['book:'+hash]&&!pending['book:'+hash])queueState('book:'+hash,{state:'purged'});
 const deleted=ConfigService.getAllListConfig('deletedBooks')||[];
 for(const b of books)if(deleted.includes(b.key)&&md5Pattern.test(b.md5||'')&&!known['book:'+b.md5]&&!readStateOutbox()['book:'+b.md5])queueState('book:'+b.md5,{state:'trash'});
 if(!known.plan&&!readStateOutbox().plan){try{const local=readPlan();if(local)queueState('plan',encodePlan(local,books));}catch(e){migrationError=e instanceof Error?e.message:'旧计划尚未同步，本机已保留';}}
 ready=true;
 if(phase==='after'){
  const purged=books.filter(b=>{const entity='book:'+b.md5;const queued=readStateOutbox()[entity];return queued?queued.value.state==='purged':known[entity]&&resolveBookState(known[entity].heads)==='purged';}).map(b=>b.key);
  ConfigService.setItem(SYNCED_PURGED_KEYS,JSON.stringify(purged));
  window.dispatchEvent(new Event('reader-center:inventory-updated'));
  stateSyncStatus(migrationError|| (conflict?'阅读数据存在并发版本，当前显示较新的版本；其他版本保留在 Vault。':Object.values(readStateOutbox()).some(p=>p.blocked)?'另一设备已更新阅读状态，本机修改已保留；请重新操作以确认新的修改。':Object.keys(readStateOutbox()).length?'本机修改等待同步':'已读取 Vault 中的阅读状态'),!!migrationError||conflict||Object.values(readStateOutbox()).some(p=>p.blocked));
 }
 schedule();
}
function convertPendingPlan(books:{key:string;md5?:string}[]){const text=localStorage.getItem(RAW_PLAN);if(!text)return;const raw=JSON.parse(text);queueState('plan',encodePlan(raw.plan,books),raw.expectedHeads);if(localStorage.getItem(RAW_PLAN)===text)localStorage.removeItem(RAW_PLAN);}
export function startReaderStateSync(){if(started)return;started=true;
 window.addEventListener(PLAN_CHANGED,(e:Event)=>{if((e as CustomEvent).detail?.remote)return;
  try{const plan=readPlan();if(!plan)return;localStorage.setItem(RAW_PLAN,JSON.stringify({plan,expectedHeads:cache().plan?.heads.map(h=>h.revision)||[]}));
   void DatabaseService.getAllRecords('books').then(convertPendingPlan).catch(e=>stateSyncStatus(e instanceof Error?e.message:'阅读计划同步失败',true));
  }catch(e){stateSyncStatus(e instanceof Error?e.message:'阅读计划同步失败',true);}
 });
}

export async function restoreSyncedBook(key:string){const book=await DatabaseService.getRecord(key,'books');if(book){await queueBookState(book,'active');if(book.md5)allowVaultBook(ConfigService,book.md5);ConfigService.setItem(SYNCED_PURGED_KEYS,JSON.stringify(readSyncedPurgedKeys(ConfigService).filter(k=>k!==key)));}ConfigService.deleteListConfig(key,'deletedBooks');}

export function applyImportedBookState(book:{key:string;md5?:string}){if(!book.md5)return;const entity='book:'+book.md5,pending=readStateOutbox()[entity],snapshot=cache()[entity],state=pending?.value.state||(snapshot?resolveBookState(snapshot.heads):null);if(!state)return;if(state==='active')ConfigService.deleteListConfig(book.key,'deletedBooks');else{ConfigService.setListConfig(book.key,'deletedBooks');ConfigService.deleteListConfig(book.key,'favoriteBooks');}}

const RAW_ANNOTATIONS='reader-os:pending-annotations:v1';
function annotationEntity(book:string,id:string){return 'annotation:'+book+':'+CryptoJS.SHA256(id).toString();}
function portableAnnotation(note:any,book:string,deleted=false){
 if(deleted)return {deleted:true,id:String(note.key),book};
 const record:any={};for(const k of ['key','chapter','text','cfi','range','notes','percentage','color'])record[k]=String(note[k]??'');
 if(typeof note.color==='number')record.color=note.color;
 record.bookKey=book;record.chapterIndex=note.chapterIndex||0;record.date={year:note.date?.year||1970,month:note.date?.month||1,day:note.date?.day||1};record.tag=Array.isArray(note.tag)?[...note.tag]:[];
 return {deleted:false,id:record.key,book,record};
}
/** Keep intent before any asynchronous identity lookup; do not acknowledge a local-only note as synced. */
export function captureAnnotation(note:any,deleted=false,book?:{md5?:unknown}){
 if(!note?.key||!note?.bookKey)return;
 const all=JSON.parse(localStorage.getItem(RAW_ANNOTATIONS)||'{}'),key=JSON.stringify([note.bookKey,note.key]);const entity=typeof book?.md5==='string'&&md5Pattern.test(book.md5)?annotationEntity(book.md5,String(note.key)):null;all[key]={note,deleted,expectedHeads:entity?(cache()[entity]?.heads||[]).map(h=>h.revision):[]};localStorage.setItem(RAW_ANNOTATIONS,JSON.stringify(all));
 stateSyncStatus('划线已保存到本机，等待写入 Vault');
 void DatabaseService.getAllRecords('books').then(books=>migrateLocalAnnotations(books,cache())).catch(e=>stateSyncStatus(e instanceof Error?e.message:'划线同步失败，本机已保留',true));
}
async function migrateLocalAnnotations(books:any[],known:Record<string,StateSnapshot>){
 const raw=JSON.parse(localStorage.getItem(RAW_ANNOTATIONS)||'{}');
 for(const [key,item] of Object.entries(raw) as any){const book=books.find(b=>b.key===item.note.bookKey);if(!md5Pattern.test(book?.md5||''))continue;const entity=annotationEntity(book.md5,String(item.note.key)),value=portableAnnotation(item.note,book.md5,item.deleted);if(!known[entity]||!sameValue(latestState(known[entity].heads).value,value)||readStateOutbox()[entity])queueState(entity,value,item.expectedHeads||[]);const current=JSON.parse(localStorage.getItem(RAW_ANNOTATIONS)||'{}');if(JSON.stringify(current[key])===JSON.stringify(item)){delete current[key];localStorage.setItem(RAW_ANNOTATIONS,JSON.stringify(current));}}
 for(const note of await DatabaseService.getAllRecords('notes')){if(typeof note?.cfi!=='string'||!note.key)continue;const book=books.find(b=>b.key===note.bookKey);if(!md5Pattern.test(book?.md5||''))continue;const entity=annotationEntity(book.md5,String(note.key));if(!known[entity]&&!readStateOutbox()[entity])queueState(entity,portableAnnotation(note,book.md5));}
}
async function applyAnnotationState(s:StateSnapshot,books:any[]){
 // Concurrent delete wins until explicitly restored; all revisions remain in the Vault.
 const value=(s.heads.find(h=>h.value.deleted)||latestState(s.heads)).value;
 const book=books.find(b=>b.md5===value.book);if(!book)return;
 const existing=(await DatabaseService.getAllRecords('notes')).find(n=>n.key===value.id);
 if(existing&&existing.bookKey!==book.key)throw Error('划线标识冲突，已保留本机数据');
 if(readStateOutbox()[s.entity])return;
 if(value.deleted){if(!existing)return;await DatabaseService.deleteRecord(value.id,'notes');}
 else {if(sameValue(existing,{...value.record,bookKey:book.key}))return;await (existing?DatabaseService.updateRecord({...value.record,bookKey:book.key},'notes'):DatabaseService.saveRecord({...value.record,bookKey:book.key},'notes'));}
 window.dispatchEvent(new CustomEvent('reader-center:annotations-updated',{detail:{bookKey:book.key}}));
}

export function isAnnotationDeleted(book:string,id:string):boolean {const entity=annotationEntity(book,id),pending=readStateOutbox()[entity];if(pending)return !!pending.value.deleted;return !!cache()[entity]?.heads.some(h=>h.value.deleted);}
