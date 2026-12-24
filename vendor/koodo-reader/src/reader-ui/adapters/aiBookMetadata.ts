import type {BookMetadataDraft} from './bookMetadata';
export type BookMetadataSource='auto'|'ai'|'google'|'openlibrary';
export interface BookMetadataAiOptions {source:BookMetadataSource;isbn:string;rewriteDescription:boolean;}
export type AiBookMetadata=Partial<Pick<BookMetadataDraft,'name'|'author'|'publisher'|'description'>> & {_source?:{label:string;url:string};_notice?:string};
export function parseAiBookMetadata(answer:string):AiBookMetadata {
 const clean=answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 let value:any;try{value=JSON.parse(clean);}catch{throw new Error('AI 未返回有效的图书信息，请重试或手动填写。');}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('AI 返回的图书信息格式不正确。');
 const result:AiBookMetadata={};for(const key of ['name','author','publisher','description'] as const){if(typeof value[key]==='string'&&value[key].trim())result[key]=value[key].trim().slice(0,key==='description'?6000:300);}
 if(typeof value._notice==='string')result._notice=value._notice.slice(0,600);
 if(value._source&&typeof value._source.label==='string'&&typeof value._source.url==='string'){
  try{const url=new URL(value._source.url);if(url.protocol==='https:'&&['books.google.com','openlibrary.org'].includes(url.hostname))result._source={label:value._source.label.slice(0,80),url:url.toString()};}catch{}
 }
 return result;
}
export function fillMissingBookMetadata(draft:BookMetadataDraft,proposal:AiBookMetadata):BookMetadataDraft {
 const result={...draft};for(const key of ['name','author','publisher','description'] as const){if(!draft[key].trim()&&proposal[key])result[key]=proposal[key]!;}return result;
}
