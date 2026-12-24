import type Note from '../../models/Note';
import type Bookmark from '../../models/Bookmark';
import { hasAnnotationQuote, hasAnnotationThought, sortAnnotationRecords, type AnnotationSort } from '../../utils/reader/annotationRecords';

export function parseSavedLocation(cfi:string):any {
 let location:any;
 try {location=JSON.parse(cfi);}catch{
  if(typeof cfi==='string'&&/^epubcfi\(.+\)$/.test(cfi))location={cfi};
 }
 if(location?.readerOsWeReadPending)throw new Error('此微信读书摘录尚未匹配本地正文，请核对图书版本或在正文中搜索摘录');
 if(!location||typeof location!=='object'||Array.isArray(location)||!(location.cfi||location.chapterHref||Number.isFinite(location.page)||Number.isFinite(location.percentage)||Number.isFinite(location.chapterDocIndex)))throw new Error('保存的位置无效，请重新选择原文');
 return {...location,count:Object.prototype.hasOwnProperty.call(location,'cfi')?'ignore':location.count};
}
interface ReadingMarkStore {
 getRecordsByBookKey: (bookKey: string, table: string) => Promise<Note[]>;
}

export async function loadReadingMarks(
 bookKey: string, tab: string, bookmarks: Bookmark[], store: ReadingMarkStore,
 sortCode?: AnnotationSort
): Promise<Array<Note | Bookmark>> {
 if (tab === 'bookmarks') return bookmarks.filter(item => item.bookKey === bookKey).reverse();

 const records = await store.getRecordsByBookKey(bookKey, 'notes');
 const matchesTab = tab === 'notes' ? hasAnnotationThought : hasAnnotationQuote;
 const matches = (records || []).filter(item => item.bookKey === bookKey && matchesTab(item));
 return sortAnnotationRecords(matches, sortCode);
}
export function createNavigationCommands({bookKey,rendition,isCurrent,onHistory,searchStyle}:{bookKey:string;rendition:any;isCurrent:()=>boolean;onHistory:(position:any)=>void;searchStyle:()=>any}) {
 let busy=false;
 const ready=()=>{if(!isCurrent())throw new Error('图书已切换，请重新打开导航');if(!rendition)throw new Error('正文尚未准备好');};
 return {
  search:async(query:string)=>{ready();const keyword=query.trim();if(!keyword)throw new Error('请输入搜索文字');const result=await rendition.doSearch(keyword);return Array.isArray(result)?result:[];},
  jump:async(item:{bookKey?:string;cfi:string},highlight=false)=>{
   ready();if(item.bookKey&&item.bookKey!==bookKey)throw new Error('该位置不属于当前图书');
   if(busy)throw new Error('正在定位，请稍候');const position=parseSavedLocation(item.cfi);busy=true;
   try {
    const current = rendition.getPosition();
    const previous = current && typeof current === "object" ? { ...current } : current;
    await rendition.goToPosition(JSON.stringify(position));
    if (!isCurrent()) return;
    onHistory(previous);
    if (highlight && position.keyword) await rendition.highlightSearchNode(position.keyword, searchStyle());
   } finally { busy = false; }
  }
 };
}
