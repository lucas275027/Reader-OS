import {validAnnotationState} from './annotationStateSchema';
import {ReadingPlan,validatePlan} from '../../reader-ui/planning/readingPlan';
export interface StateRevision {schema:1;entity:string;revision:string;parents:string[];updatedAt:number;value:any;}
export interface StateSnapshot {entity:string;heads:StateRevision[];revisions?:string[];}
export const md5Pattern=/^[a-f0-9]{32}$/;
export function encodePlan(plan:ReadingPlan,books:{key:string;md5?:string}[]):ReadingPlan {
 validatePlan(plan);
 const portable={...plan,books:plan.books.map(b=>{const md5=b.key.startsWith('missing:')?b.key.slice(8):books.find(v=>v.key===b.key)?.md5;if(!md5||!md5Pattern.test(md5))throw Error('计划中有图书缺少文件指纹，本机计划已保留；请等待书库完成同步');return {...b,key:md5};})};
 return portable;
}
export function decodePlan(plan:ReadingPlan,books:{key:string;md5?:string}[]):ReadingPlan {validatePlan(plan);if(plan.books.some(b=>!md5Pattern.test(b.key)))throw Error('计划图书身份无效');return {...plan,books:plan.books.map(b=>({...b,key:books.find(v=>v.md5===b.key)?.key||'missing:'+b.key}))};}
export function validStateValue(entity:string,value:any):boolean {
 if(/^weread-link:[a-f0-9]{32}$/.test(entity))return !!value&&Object.keys(value).length===1&&typeof value.bookId==='string'&&/^[A-Za-z0-9_-]{0,300}$/.test(value.bookId);
 if(/^book:[a-f0-9]{32}$/.test(entity))return value&&Object.keys(value).length===1&&['active','trash','purged'].includes(value.state);
 if(entity.startsWith('annotation:'))return validAnnotationState(entity,value);
 if(entity!=='plan')return false;
 try{validatePlan(value);return value.books.every((b:any)=>md5Pattern.test(b.key));}catch{return false;}
}
export function validStateRevision(r:any):r is StateRevision {return r&&r.schema===1&&typeof r.entity==='string'&&validStateValue(r.entity,r.value)&&/^[a-f0-9]{64}$/.test(r.revision)&&Array.isArray(r.parents)&&r.parents.length<=100&&r.parents.every((p:any)=>typeof p==='string'&&/^[a-f0-9]{64}$/.test(p))&&Number.isSafeInteger(r.updatedAt)&&r.updatedAt>=0;}
export function resolveBookState(heads:StateRevision[]):'active'|'trash'|'purged' {return heads.some(h=>h.value.state==='purged')?'purged':heads.some(h=>h.value.state==='trash')?'trash':'active';}
export function latestState(heads:StateRevision[]):StateRevision {return [...heads].sort((a,b)=>a.updatedAt-b.updatedAt||a.revision.localeCompare(b.revision)).slice(-1)[0];}
