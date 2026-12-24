export type PageMap = {chapterPages:number[];chapterOffsets:number[];totalPage:number};
export function pagePreview(map:PageMap|undefined,page:number,docs:any[]) {
 if(!map || !Number.isFinite(page) || page<1 || page>map.totalPage)return '';
 const index=map.chapterPages.findIndex((size,i)=>size>0 && page<=map.chapterOffsets[i]+size);
 return index<0?'':docs[index]?.label || `第 ${index+1} 章`;
}
export function chapterPagesLeft(map:PageMap|undefined,index:number,currentPage:number):number|null {
 if(!map || !Number.isInteger(index) || index<0 || index>=map.chapterPages.length || currentPage<1)return null;
 const start=map.chapterOffsets[index],size=map.chapterPages[index];
 return currentPage>start && currentPage<=start+size?Math.max(0,start+size-currentPage):null;
}
export const textForCounting=(text:string)=>text.replace(/\s/gu,'');
export function characterCount(text:string){let count=0;for(const _char of text)count++;return count;}
async function chapterText(doc:any,signal:AbortSignal):Promise<string> {
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 let parsed:Document;
 if(typeof doc?.text?.createDocument==='function'){
  // EPUB exposes plain chapter documents: no image/font/resource loading or URL references.
  parsed=await doc.text.createDocument();
 }else if(typeof doc?.text==='string')parsed=new DOMParser().parseFromString(doc.text,'text/html');
 else if(typeof doc?.text?.load==='function'){
  const url=await doc.text.load();
  try{
   if(signal.aborted)throw new DOMException('Cancelled','AbortError');
   const response=await fetch(url,{signal});if(!response.ok)throw Error('无法读取章节统计');
   parsed=new DOMParser().parseFromString(await response.text(),'text/html');
  }finally{await doc.text.unload?.();}
 }else throw Error('该格式暂不提供字数统计');
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 parsed.querySelectorAll('script,style,noscript,svg,head').forEach(node=>node.remove());
 const body=parsed.body || parsed.getElementsByTagName('body')[0];
 return textForCounting(body?.textContent || '');
}
const currentTexts=new WeakMap<object,{index:number;text:string}>();
type Counts={chapters:number[];total:number};
const counts=new WeakMap<object,Counts>();
/** Count one chapter at a time; retain totals only, not a second copy of the book. */
export async function countBookCharacters(rendition:any,signal:AbortSignal,format=''):Promise<Counts> {
 if(format==='PDF'||format.startsWith('CB'))throw Error('原生 PDF 和图片书暂不提供字数统计');
 const cached=counts.get(rendition);if(cached)return cached;
 const docs=rendition.getChapterDoc?.();if(!docs?.length)throw Error('该格式暂不提供字数统计');
 const chapters:number[]=[];
 for(const doc of docs){chapters.push(characterCount(await chapterText(doc,signal)));await new Promise(resolve=>setTimeout(resolve,0));}
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 const result={chapters,total:chapters.reduce((a,b)=>a+b,0)};counts.set(rendition,result);return result;
}
/** Locate by the engine's visible text anchor, never total characters × percentage. */
export async function remainingCharacters(rendition:any,counts:Counts,signal:AbortSignal) {
 const position=rendition.getPosition?.() || {},index=Number(position.chapterDocIndex);
 if(!Number.isInteger(index) || index<0 || index>=counts.chapters.length)return null;
 const cached=currentTexts.get(rendition);
 const text=cached?.index===index?cached.text:await chapterText(rendition.getChapterDoc()[index],signal),anchor=textForCounting(position.text || '');
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 currentTexts.set(rendition,{index,text});
 const offset=anchor?text.indexOf(anchor):-1;
 if(offset<0 || text.indexOf(anchor,offset+1)>=0)return null;
 const chapter=characterCount(text.slice(offset));
 return {chapter,book:chapter+counts.chapters.slice(index+1).reduce((a,b)=>a+b,0)};
}
