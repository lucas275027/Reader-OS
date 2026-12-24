export function validAnnotationState(entity:string,v:any):boolean {
 if(!/^annotation:[a-f0-9]{32}:[a-f0-9]{64}$/.test(entity)||!v||typeof v.deleted!=='boolean'||typeof v.id!=='string'||!v.id||v.id.length>200||v.book!==entity.split(':')[1])return false;
 if(v.deleted)return Object.keys(v).every(k=>['deleted','id','book'].includes(k));
 if(Object.keys(v).some(k=>!['deleted','id','book','record'].includes(k)))return false;
 const n=v.record;if(!n||n.key!==v.id||n.bookKey!==v.book)return false;
 const limits:any={key:200,bookKey:32,chapter:1000,text:20000,cfi:20000,range:20000,notes:50000,percentage:100,color:100};
 if(Object.entries(limits).some(([k,max])=>k==='color'&&Number.isInteger(n[k])&&n[k]>=0&&n[k]<8?false:typeof n[k]!=='string'||n[k].length>(max as number)))return false;
 return Number.isInteger(n.chapterIndex)&&n.chapterIndex>=0&&n.chapterIndex<=1000000&&n.date&&['year','month','day'].every(k=>Number.isInteger(n.date[k]))&&Array.isArray(n.tag)&&n.tag.length<=50&&n.tag.every((t:any)=>typeof t==='string'&&t.length<=100)&&Object.keys(n).every(k=>k in limits||['chapterIndex','date','tag'].includes(k))&&JSON.stringify(v).length<120000;
}
