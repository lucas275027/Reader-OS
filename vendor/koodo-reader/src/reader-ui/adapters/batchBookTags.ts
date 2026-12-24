import type Book from '../../models/Book';
import {parseBookTags,validBookTags} from './bookTags';
import {metadataFields} from '../../utils/reader/bookMetadataSync';
interface Services {
 get:(key:string)=>Promise<Book|null>;
 publish:(book:Book)=>Promise<Book>;
 save:(book:Book)=>Promise<void>;
 exclusive:<T>(job:()=>Promise<T>)=>Promise<T>;
}
export interface BatchTagResult {saved:number;skipped:number;failed:{key:string;name:string;error:string;before?:Book;accepted?:Book}[];remaining:number;pending:string[];}
/** Read under the existing metadata lock; retries never replace unrelated edits or tags. */
export async function addBatchBookTags(keys:string[],tags:string[],services:Services,options:{signal?:AbortSignal;recoveries?:BatchTagResult['failed'];onProgress?:(done:number,total:number)=>void}={}):Promise<BatchTagResult>{
 if(!validBookTags(tags)||!tags.length)throw Error('请先选择或输入要添加的分类标签');
 const unique=[...new Set(keys.filter(Boolean))];if(!unique.length)throw Error('请先选择图书');
 const result:BatchTagResult={saved:0,skipped:0,failed:[],remaining:0,pending:[]};
 for(let i=0;i<unique.length;i++){
  if(options.signal?.aborted){result.pending=unique.slice(i);break;}
  const key=unique[i];let name=key;
  let receipt=options.recoveries?.find(f=>f.key===key&&f.accepted);
  try{
   const outcome=await services.exclusive(async()=>{
    if(options.signal?.aborted)return 'pending';
    let current=await services.get(key);if(!current)throw Error('图书已不存在');name=current.name||key;
    if(options.signal?.aborted)return 'pending';
    if((current as any).readerMetadataConflicts?.length)throw Error('资料存在同步冲突，请先打开图书信息处理');
    let recovered=false;
    if(receipt?.before&&receipt.accepted&&current.md5===receipt.before.md5&&JSON.stringify(metadataFields(current))===JSON.stringify(metadataFields(receipt.before))&&JSON.stringify((current as any).readerMetadataHeads)===JSON.stringify((receipt.before as any).readerMetadataHeads)){
     // The Vault already accepted this revision; retry only the failed local write.
     current={...current,...metadataFields(receipt.accepted),readerMetadataHeads:(receipt.accepted as any).readerMetadataHeads,readerMetadataConflicts:(receipt.accepted as any).readerMetadataConflicts,readerMetadataBackup:(receipt.accepted as any).readerMetadataBackup||(current as any).readerMetadataBackup} as Book;
     await services.save(current);receipt=undefined;recovered=true;
    }else receipt=undefined;
    const merged=parseBookTags([...(current.tags||[]),...tags].join(','));
    if(JSON.stringify(merged)===JSON.stringify(current.tags||[]))return recovered?'saved':'skipped';
    const accepted=await services.publish({...current,tags:merged});
    receipt={key,name,error:'',before:current,accepted};
    await services.save(accepted);return 'saved';
   });
   if(outcome==='pending'){result.pending=unique.slice(i);break;}
   result[outcome]++;
  }catch(reason){result.failed.push({...receipt,key,name,error:reason instanceof Error?reason.message:'标签保存失败'});}
  options.onProgress?.(i+1,unique.length);
 }
 result.remaining=result.pending.length;return result;
}
