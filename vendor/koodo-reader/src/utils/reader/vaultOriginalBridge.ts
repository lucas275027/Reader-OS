let sequence=0;
/** Import completion requires a successful Vault write, not a fire-and-forget message. */
export async function persistVaultOriginal(file:File):Promise<void> {
 if(window.parent===window)return;
 const data=await new Promise<ArrayBuffer>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result as ArrayBuffer);reader.onerror=()=>reject(reader.error||Error('原书读取失败'));reader.readAsArrayBuffer(file);});
 const parent=window.parent,requestId=`original-${Date.now()}-${++sequence}`;
 await new Promise<void>((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',listener);};
  const listener=(event:MessageEvent)=>{
   if(event.source!==parent||event.data?.type!=='reader-center:persist-books-result'||event.data.requestId!==requestId)return;
   cleanup();if(event.data.saved===true)resolve();else reject(Error(event.data.error||'原书保存失败'));
  };
  const timer=setTimeout(()=>{cleanup();reject(Error('原书保存超时，请检查网盘或磁盘状态后重试'));},60000);
  window.addEventListener('message',listener);
  try{parent.postMessage({type:'reader-center:persist-books',requestId,files:[{name:file.name,data}]},'*',[data]);}catch(reason){cleanup();reject(reason);}
 });
}
