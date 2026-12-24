import type {AiReaderHttpRequest,AiReaderHttpResponse} from './AiReaderService';
export type BookDescriptionSource='auto'|'ai'|'google'|'openlibrary';
export interface BookDescriptionInput {name:string;author:string;publisher:string;description:string;source:BookDescriptionSource;isbn:string;rewriteDescription:boolean;}
export interface BookDescriptionEvidence {name:string;author:string;publisher:string;description:string;label:string;url:string;}
type Request=(input:AiReaderHttpRequest)=>Promise<AiReaderHttpResponse>;
export function readBookDescriptionInput(context:string):BookDescriptionInput {
 let value:any;try{value=JSON.parse(context);}catch{throw new Error('图书补齐参数无效，请重新打开编辑窗口。');}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('图书补齐参数无效。');
 const source=value.source??'auto';if(!['auto','ai','google','openlibrary'].includes(source))throw new Error('不支持此图书数据源。');
 const string=(key:string,max:number)=>typeof value[key]==='string'?value[key].trim().slice(0,max):'';
 const isbn=string('isbn',32).replace(/[\s-]/g,'').toUpperCase();
 if(isbn&&!validIsbn(isbn))throw new Error('ISBN 格式或校验位不正确。');
 return {name:string('name',300),author:string('author',300),publisher:string('publisher',300),description:string('description',6000),source,isbn,rewriteDescription:value.rewriteDescription===true};
}
function validIsbn(value:string):boolean {
 if(/^\d{13}$/.test(value))return [...value].reduce((sum,c,i)=>sum+Number(c)*(i%2?3:1),0)%10===0;
 return /^\d{9}[\dX]$/.test(value)&&[...value].reduce((sum,c,i)=>sum+(c==='X'?10:Number(c))*(10-i),0)%11===0;
}
const normalized=(text:string)=>text.toLowerCase().replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]|【[^】]*】/g,'').replace(/[^\p{L}\p{N}]/gu,'');
const plain=(value:unknown,max:number)=>typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|quot|lt|gt);/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
function matches(input:BookDescriptionInput,title:unknown,authors:unknown,isbns:unknown):boolean {
 if(input.isbn)return Array.isArray(isbns)&&isbns.includes(input.isbn);
 const name=normalized(input.name),candidate=normalized(plain(title,600));
 if(!name||!candidate||!(name===candidate||((name.startsWith(candidate)||candidate.startsWith(name))&&Math.min(name.length,candidate.length)/Math.max(name.length,candidate.length)>=.65)))return false;
 const author=normalized(input.author);if(!author)return false; // Ambiguous title-only matches must not silently become evidence.
 return Array.isArray(authors)&&authors.some(value=>{const name=normalized(plain(value,300));return name&&(author.includes(name)||name.includes(author));});
}
async function json(request:Request,url:string):Promise<any>{
 const result=await request({url,method:'GET',headers:{Accept:'application/json'},body:'',throw:false});
 if(result.status<200||result.status>=300)throw new Error(`图书数据源请求失败 (${result.status})`);
 const value=result.json;if(!value||typeof value!=='object')throw new Error('图书数据源返回无效内容。');return value;
}
async function google(input:BookDescriptionInput,request:Request):Promise<BookDescriptionEvidence|null>{
 const query=input.isbn?`isbn:${input.isbn}`:`${input.name} ${input.author}`;
 const search=await json(request,`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=5&printType=books`);
 for(const item of Array.isArray(search.items)?search.items.slice(0,5):[]){
  const info=item?.volumeInfo;if(!info||typeof item.id!=='string'||!matches(input,info.title,info.authors,Array.isArray(info.industryIdentifiers)?info.industryIdentifiers.map((x:any)=>x?.identifier):[]))continue;
  let full=info;if(!plain(info.description,16000)){const detail=await json(request,`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(item.id)}`);full=detail.volumeInfo??info;}
  const description=plain(full.description,16000);if(description.length<40)continue;
  return {name:plain(info.title,300),author:(Array.isArray(info.authors)?info.authors:[]).map((v:unknown)=>plain(v,300)).join('、').slice(0,300),publisher:plain(full.publisher,300),description,label:'Google Books',url:`https://books.google.com/books?id=${encodeURIComponent(item.id)}`};
 }
 return null;
}
let nextOpenLibraryRequest=0;
async function openLibraryJson(request:Request,url:string){
 const wait=Math.max(0,nextOpenLibraryRequest-Date.now());nextOpenLibraryRequest=Math.max(Date.now(),nextOpenLibraryRequest)+1100;
 if(wait)await new Promise(resolve=>setTimeout(resolve,wait));return json(request,url);
}
async function openlibrary(input:BookDescriptionInput,request:Request):Promise<BookDescriptionEvidence|null>{
 const query=input.isbn?`isbn=${encodeURIComponent(input.isbn)}`:`title=${encodeURIComponent(input.name)}&author=${encodeURIComponent(input.author)}`;
 const search=await openLibraryJson(request,`https://openlibrary.org/search.json?${query}&limit=3&fields=key,title,author_name,isbn`);
 for(const item of Array.isArray(search.docs)?search.docs.slice(0,3):[]){
  if(!/^\/works\/OL\d+W$/.test(item?.key)||!matches(input,item.title,item.author_name,item.isbn))continue;
  const work=await openLibraryJson(request,`https://openlibrary.org${item.key}.json`);
  const description=plain(typeof work.description==='string'?work.description:work.description?.value,16000);if(description.length<40)continue;
  return {name:plain(item.title,300),author:(Array.isArray(item.author_name)?item.author_name:[]).map((v:unknown)=>plain(v,300)).join('、').slice(0,300),publisher:'',description,label:'Open Library',url:`https://openlibrary.org${item.key}`};
 }
 return null;
}
export async function lookupBookDescription(input:BookDescriptionInput,request:Request):Promise<{evidence:BookDescriptionEvidence|null;notice:string}>{
 if(input.source==='ai')return {evidence:null,notice:'AI 生成，未使用外部书目来源，请核对事实。'};
 if(!input.isbn&&(!input.name||!input.author)){
  if(input.source!=='auto')throw new Error('请输入书名和作者，或提供 ISBN，以避免匹配到同名书。');
  return {evidence:null,notice:'缺少可用于可靠匹配的作者或 ISBN，已改用 AI 生成，请核对事实。'};
 }
 const providers=input.source==='auto'?['google','openlibrary']:[input.source];
 const errors:string[]=[];
 for(const provider of providers){try{const evidence=await (provider==='google'?google:openlibrary)(input,request);if(evidence)return {evidence,notice:`根据 ${evidence.label} 的书目简介整理，请核对匹配版本。`};}catch(error){errors.push(error instanceof Error?error.message:'数据源不可用');}}
 if(input.source!=='auto')throw new Error(errors[0]||'没有找到书名、作者或 ISBN 一致且含简介的记录，请换用其他数据源。');
 return {evidence:null,notice:'外部数据源未提供可靠匹配的简介，已改用 AI 生成，请核对事实。'};
}
