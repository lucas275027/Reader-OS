export type ReaderPreferenceValues = Record<string,string>;
/** Talks to the existing runtime store; no second copy of preferences is created. */
export function requestReaderPreferences(frame:HTMLIFrameElement,origin:string,patch?:ReaderPreferenceValues):Promise<ReaderPreferenceValues> {
 const target=frame.contentWindow;
 if(!target)return Promise.reject(Error('阅读器尚未就绪，请重试。'));
 const requestId=`preferences-${Date.now()}-${Math.random().toString(36).slice(2)}`;
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{window.removeEventListener('message',reply);clearInterval(retry);clearTimeout(timeout);};
  const reply=(event:MessageEvent)=>{
   if(event.source!==target||event.origin!==origin||event.data?.type!=='reader-center:preferences-result'||event.data.requestId!==requestId)return;
   cleanup();
   if(event.data.error){reject(Error(String(event.data.error)));return;}
   const values=event.data.values;
   if(!values||typeof values!=='object'||Array.isArray(values)||Object.values(values).some(v=>typeof v!=='string')){reject(Error('偏好设置响应无效'));return;}
   resolve(values);
  };
  const send=()=>target.postMessage({type:'reader-center:preferences',requestId,...(patch?{patch}:{})},origin);
  window.addEventListener('message',reply);
  const retry=setInterval(send,400);
  const timeout=setTimeout(()=>{cleanup();reject(Error('读取设置超时，请打开 Reader OS 后重试。'));},10000);
  send();
 });
}
