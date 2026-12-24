import type Book from '../../models/Book';
import {PRIMARY_CATEGORIES,PrimaryCategory,validPrimaryCategory} from '../../models/bookCategories';
import {bookMatchesTag,parseBookTags,validBookTags} from './bookTags';
import {metadataFields} from '../../utils/reader/bookMetadataSync';
export {PRIMARY_CATEGORIES};
export interface ClassificationProposal {key:string;category:PrimaryCategory;tags:string[];confidence:'high'|'medium'|'low';reason:string;fingerprint:string;manualOverride?:boolean;}
export function classificationInput(b:any){return {key:b.key,name:String(b.name||'').slice(0,300),author:String(b.author||'').slice(0,200),publisher:String(b.publisher||'').slice(0,200),description:String(b.description||'').replace(/<[^>]*>/g,'').slice(0,1200),tags:Array.isArray(b.tags)?b.tags.filter((t:any)=>typeof t==='string').slice(0,10).map((t:string)=>t.slice(0,100)):[]};}
export function classificationFingerprint(b:any){return JSON.stringify([b.md5||'',b.name||'',b.author||'',b.publisher||'',b.description||'']);}
export function classificationCategoryMatches(book:{primaryCategory?:string;tags?:string[]},value:string){return !value||value===':unclassified'?!value||!book.primaryCategory||book.primaryCategory==='未分类':value.startsWith(':tag:')?bookMatchesTag(book,value.slice(5)):book.primaryCategory===value;}
export function parseClassifications(raw:string,books:Book[]):ClassificationProposal[]{
 if(typeof raw!=='string'||raw.length>24000)throw Error('AI 分类结果过长或无效，请重试');let data:any;
 try{data=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{throw Error('AI 未返回有效分类，请重试');}
 const list=data?.books,seen=new Set<string>();
 if(!Array.isArray(list)||list.length!==books.length||!list.length||list.length>8||list.some(p=>!p||typeof p.key!=='string'||!books.some(b=>b.key===p.key)||seen.has(p.key)||!seen.add(p.key)||!validPrimaryCategory(p.category)||!validBookTags(p.tags)||p.tags.length>6||p.tags.some((t:string)=>t.includes('/')||[...PRIMARY_CATEGORIES,'未分类'].includes(t))||!['high','medium','low'].includes(p.confidence)||typeof p.reason!=='string'||!p.reason.trim()||p.reason.length>500))throw Error('AI 分类结果不符合固定分类规则，请重试');
 return list.map(p=>({key:p.key,category:p.category,tags:[...p.tags],confidence:p.confidence,reason:p.reason.trim(),fingerprint:classificationFingerprint(books.find(b=>b.key===p.key))}));
}
export interface ClassificationRecovery {before:Book;accepted:Book;}
export class ClassificationSaveError extends Error {constructor(public recovery:ClassificationRecovery){super('Vault 已保存，但本机落盘失败；请在本窗口重试保存。');}}
interface Services {get:(key:string)=>Promise<Book|null>;deleted:(key:string)=>boolean;publish:(book:Book)=>Promise<Book>;save:(book:Book)=>Promise<void>;exclusive:<T>(job:()=>Promise<T>)=>Promise<T>;}
export function applyClassification(p:ClassificationProposal,services:Services,recovery?:ClassificationRecovery):Promise<Book>{return services.exclusive(async()=>{
 let current=await services.get(p.key);if(!current||services.deleted(p.key))throw Error('图书已移除，未应用分类');
 if((current as any).readerMetadataConflicts?.length)throw Error('资料存在同步冲突，请先处理');
 if(!validPrimaryCategory(p.category)||!validBookTags(p.tags))throw Error('分类或标签无效');
 if(recovery){
  if(current.md5!==recovery.before.md5||JSON.stringify(metadataFields(current))!==JSON.stringify(metadataFields(recovery.before))||JSON.stringify((current as any).readerMetadataHeads)!==JSON.stringify((recovery.before as any).readerMetadataHeads))throw Error('资料已变化，请重新打开书架核对已保存分类');
  const accepted={...current,...metadataFields(recovery.accepted),readerMetadataHeads:(recovery.accepted as any).readerMetadataHeads,readerMetadataConflicts:(recovery.accepted as any).readerMetadataConflicts} as Book;
  try{await services.save(accepted);}catch{throw new ClassificationSaveError(recovery);}return accepted;
 }
 if(current.primaryCategory!==undefined)throw Error('这本书已确定主分类，已保留现有设置');
 if(classificationFingerprint(current)!==p.fingerprint)throw Error('书籍资料已变化，请重新推荐');
 const tags=parseBookTags([...(current.tags||[]),...p.tags].join(','));
 const accepted=await services.publish({...current,primaryCategory:p.category,categorySource:p.manualOverride?'manual':'ai',tags});
 try{await services.save(accepted);}catch{throw new ClassificationSaveError({before:current,accepted});}return accepted;
 });}
