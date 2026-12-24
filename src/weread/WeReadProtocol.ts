import type {WeReadInlineLayout} from './WeReadInlineViewer';
export const WEREAD_ACTIONS=['localLinks','linkLocalBook','autoLinkLocalBook','syncLocalNotes','inlineLayout','inlineClose','status','syncShelf','notebooks','cover','progress','previewNotes','importNotes','openBook','openBookBrowser','openShelf','settings','disconnect'] as const;
export type WeReadAction=typeof WEREAD_ACTIONS[number];
export interface WeReadRequest {action:WeReadAction;bookId?:string;localMd5?:string;previewId?:string;bounds?:WeReadInlineLayout;}
export function parseWeReadRequest(raw:unknown):(WeReadRequest&{type:'reader-center:weread-request';requestId:string})|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;const r=raw as Record<string,unknown>;
 if(r.type!=='reader-center:weread-request'||typeof r.requestId!=='string'||!r.requestId||r.requestId.length>100||!WEREAD_ACTIONS.includes(r.action as WeReadAction))return null;
 const action=r.action as WeReadAction;
 let bounds:WeReadInlineLayout|undefined;if(action==='inlineLayout'){const b=r.bounds as Record<string,unknown>|undefined;const keys=['left','top','width','height','viewportWidth','viewportHeight'];if(!b||keys.some(k=>typeof b[k]!=='number'||!Number.isFinite(b[k])||Number(b[k])<0||Number(b[k])>20000)||Number(b.width)<1||Number(b.height)<1||Number(b.viewportWidth)<1||Number(b.viewportHeight)<1||Number(b.left)+Number(b.width)>Number(b.viewportWidth)+2||Number(b.top)+Number(b.height)>Number(b.viewportHeight)+2)return null;bounds=b as unknown as WeReadInlineLayout;}
 if(['cover','progress','previewNotes','openBook','openBookBrowser'].includes(action)&&(typeof r.bookId!=='string'||!r.bookId||r.bookId.length>300))return null;
 if(['linkLocalBook','autoLinkLocalBook','syncLocalNotes'].includes(action)&&(typeof r.localMd5!=='string'||!/^[a-f0-9]{32}$/.test(r.localMd5)))return null;
 if((action==='linkLocalBook'||action==='autoLinkLocalBook')&&(typeof r.bookId!=='string'||!/^[A-Za-z0-9_-]{0,300}$/.test(r.bookId)||(action==='autoLinkLocalBook'&&!r.bookId)))return null;
 if(action==='importNotes'&&(typeof r.previewId!=='string'||!r.previewId||r.previewId.length>100))return null;
 return {type:'reader-center:weread-request',requestId:r.requestId,action,...(bounds?{bounds}:{}),...(typeof r.localMd5==='string'?{localMd5:r.localMd5}:{}),...(typeof r.bookId==='string'?{bookId:r.bookId}:{}),...(typeof r.previewId==='string'?{previewId:r.previewId}:{})};
}
