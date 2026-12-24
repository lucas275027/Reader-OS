export interface WeReadCommand {action:'localLinks'|'linkLocalBook'|'autoLinkLocalBook'|'syncLocalNotes'|'inlineLayout'|'inlineClose'|'status'|'syncShelf'|'notebooks'|'cover'|'progress'|'previewNotes'|'importNotes'|'openBook'|'openBookBrowser'|'openShelf'|'settings'|'disconnect';bookId?:string;localMd5?:string;previewId?:string;bounds?:{left:number;top:number;width:number;height:number;viewportWidth:number;viewportHeight:number};}
export interface WeReadBook {key:string;bookId:string;title:string;author:string;cover?:string;readerLink?:string;deepLink?:string;progress?:number;lastReadAt?:number;}
export interface WeReadCache {books:WeReadBook[];albums:WeReadBook[];articleCount:number;syncedAt:number;}
export interface WeReadStatus {enabled:boolean;configured:boolean;cache:WeReadCache;}
export interface WeReadPreview {id:string;bookId:string;items:{id:string;quote:string;note:string;chapter:string;createdAt:number}[];}
export function requestWeRead(command:WeReadCommand,signal?:AbortSignal):Promise<any>{
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('操作已取消'));return;}
  if(window.parent===window){reject(Error('此功能需要在更新后的 Reader OS 插件内使用。'));return;}
  const requestId=`weread-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const cleanup=()=>{window.removeEventListener('message',receive);signal?.removeEventListener('abort',abort);clearTimeout(timer);};
  const abort=()=>{cleanup();reject(Error('操作已取消'));};
  const receive=(event:MessageEvent)=>{const data=event.data;if(event.source!==window.parent||!data||data.type!=='reader-center:weread-result'||data.requestId!==requestId)return;cleanup();if(typeof data.error==='string')reject(Error(data.error));else resolve(data.result);};
  const timer=setTimeout(()=>{cleanup();reject(Error('连接 Reader OS 超时，请确认已安装新版插件，再重试。'));},command.action==='cover'?15000:60000);
  window.addEventListener('message',receive);signal?.addEventListener('abort',abort,{once:true});
  window.parent.postMessage({type:'reader-center:weread-request',requestId,...command},'*');
 });
}
