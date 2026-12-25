import { folderAncestors } from '../storage/ReaderDataPaths';
import {validAnnotationState} from './AnnotationStateSchema';
import {createHash} from 'node:crypto';
export const READER_STATE_FOLDER='Reader Center/Sync/Reader State';
export interface ReaderStateSave {entity:string;expectedHeads:string[];value:unknown;}
export interface ReaderStateRevision {schema:1;entity:string;revision:string;parents:string[];updatedAt:number;value:unknown;}
export interface ReaderStateSnapshot {entity:string;heads:ReaderStateRevision[];revisions?:string[];}
interface StateVault {getFiles():Array<{path:string;stat:{size:number}}>;getAbstractFileByPath(path:string):unknown;read(file:{path:string}):Promise<string>;createFolder(path:string):Promise<unknown>;create(path:string,text:string):Promise<unknown>;}
const hash=/^[a-f0-9]{64}$/,md5=/^[a-f0-9]{32}$/;
const heads=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=100&&new Set(v).size===v.length&&v.every(h=>typeof h==='string'&&hash.test(h));
export function validReaderState(entity:unknown,value:any):boolean {
 if(typeof entity!=='string')return false;
 if(/^weread-link:[a-f0-9]{32}$/.test(entity))return !!value&&Object.keys(value).length===1&&typeof value.bookId==='string'&&/^[A-Za-z0-9_-]{0,300}$/.test(value.bookId);
 if(entity.startsWith('annotation:'))return validAnnotationState(entity,value)&&createHash('sha256').update(value.id).digest('hex')===entity.split(':')[2];
 if(/^book:[a-f0-9]{32}$/.test(entity))return value&&Object.keys(value).length===1&&['active','trash','purged'].includes(value.state);
 if(entity!=='plan'||!value||value.schema!==1||typeof value.goal!=='string'||!value.goal.trim()||value.goal.length>500||!Number.isInteger(value.minutes)||value.minutes<15||value.minutes>90||typeof value.start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.start)||!Number.isFinite(Date.parse(value.start))||new Date(value.start).toISOString().slice(0,10)!==value.start)return false;
 if(!Array.isArray(value.books)||value.books.length<1||value.books.length>4||new Set(value.books.map((b:any)=>b?.key)).size!==value.books.length||value.books.some((b:any)=>!b||typeof b.key!=='string'||!md5.test(b.key)||typeof b.reason!=='string'||!b.reason.trim()||b.reason.length>400||typeof b.question!=='string'||!b.question.trim()||b.question.length>300))return false;
 return Array.isArray(value.done)&&value.done.length<=28&&value.done.every((n:any)=>Number.isInteger(n)&&n>=0&&n<28)&&value.reflections&&typeof value.reflections==='object'&&!Array.isArray(value.reflections)&&Object.entries(value.reflections).every(([k,v])=>/^([0-9]|1[0-9]|2[0-7])$/.test(k)&&typeof v==='string'&&v.length<=1000);
}
function clean(entity:string,value:any){return entity.startsWith('weread-link:')?{bookId:value.bookId}:entity.startsWith('annotation:')?JSON.parse(JSON.stringify(value)):entity==='plan'?{schema:1,goal:value.goal,minutes:value.minutes,start:value.start,books:value.books.map((b:any)=>({key:b.key,reason:b.reason,question:b.question})),done:[...value.done],reflections:{...value.reflections}}:{state:value.state};}
export function parseReaderStateSave(v:any):ReaderStateSave|null {return v&&heads(v.expectedHeads)&&validReaderState(v.entity,v.value)?{entity:v.entity,expectedHeads:[...v.expectedHeads],value:clean(v.entity,v.value)}:null;}
function body(r:Omit<ReaderStateRevision,'revision'>){return {schema:1,entity:r.entity,parents:[...r.parents].sort(),updatedAt:r.updatedAt,value:clean(r.entity,r.value)};}
function digest(r:Omit<ReaderStateRevision,'revision'>){return createHash('sha256').update(JSON.stringify(body(r))).digest('hex');}
/** Append-only revisions survive cloud merges; device-local identifiers never leave the runtime. */
export class VaultReaderStateStore {
 private writesPaused = false;
 pauseWrites(): void { this.writesPaused = true; }
 private queue:Promise<unknown>=Promise.resolve();
 constructor(private vault:StateVault,private readonly folder=READER_STATE_FOLDER){}
 async settled():Promise<void>{await this.queue;}
 async readAll():Promise<ReaderStateSnapshot[]>{
  const files=this.vault.getFiles().filter(f=>f.path.startsWith(this.folder+'/')&&f.path.endsWith('.json'));
  if(files.length>20000)throw Error('阅读同步版本过多，请检查同步文件夹');
  const records=new Map<string,ReaderStateRevision>();
  for(const file of files){
   if(file.stat.size>500000)throw Error('阅读同步文件过大');
   const text=await this.vault.read(file);if(text.length>500000)throw Error('阅读同步文件过大');
   let r:ReaderStateRevision;try{r=JSON.parse(text);}catch{throw Error('阅读状态尚未同步完整，请稍后重试');}
   if(!r||r.schema!==1||!heads(r.parents)||!validReaderState(r.entity,r.value)||!Number.isSafeInteger(r.updatedAt)||r.updatedAt<0||!hash.test(r.revision)||digest(r)!==r.revision||file.path!==`${this.folder}/${r.entity.replace(/:/g,'-')}/${r.revision}.json`)throw Error('阅读同步文件校验失败，已保留本机状态');
   records.set(r.revision,r);
  }
  const groups=new Map<string,ReaderStateRevision[]>(),parents=new Set<string>();
  for(const r of records.values()){
   for(const p of r.parents){if(records.get(p)?.entity!==r.entity)throw Error('阅读状态尚未同步完整，请稍后重试');parents.add(p);}
   groups.set(r.entity,[...(groups.get(r.entity)||[]),r]);
  }
  return [...groups].map(([entity,list])=>({entity,revisions:list.map(r=>r.revision),heads:list.filter(r=>!parents.has(r.revision)).sort((a,b)=>a.revision.localeCompare(b.revision))}));
 }
 save(input:ReaderStateSave):Promise<ReaderStateRevision>{
   if (this.writesPaused) return Promise.reject(new Error('阅读数据正在移动，请稍后重试'));const task=this.queue.then(()=>this.saveNow(input));this.queue=task.catch(()=>{});return task;}
 private async saveNow(input:ReaderStateSave){
  const request=parseReaderStateSave(input);if(!request)throw Error('阅读同步状态无效');
  const snapshot=(await this.readAll()).find(s=>s.entity===request.entity),current=snapshot?.heads.map(r=>r.revision).sort()||[];
  if(JSON.stringify(current)!==JSON.stringify([...request.expectedHeads].sort()))throw Error('另一设备已更新阅读状态；本机修改已保留，请等待同步后重新操作');
  const b={schema:1 as const,entity:request.entity,parents:current,updatedAt:Date.now(),value:request.value},r={...b,revision:digest(b)};
  for(const folder of folderAncestors(`${this.folder}/${request.entity.replace(/:/g,'-')}`))if(!this.vault.getAbstractFileByPath(folder))await this.vault.createFolder(folder);
  const path=`${this.folder}/${request.entity.replace(/:/g,'-')}/${r.revision}.json`;
  if(!this.vault.getAbstractFileByPath(path))await this.vault.create(path,JSON.stringify(r,null,2));
  return r;
 }
}
