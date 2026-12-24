import {persistVaultOriginal} from './vaultOriginalBridge';
declare const it:any,expect:any,jest:any;
it('waits for the trusted Vault acknowledgement and propagates write failures',async()=>{
 const original=window.parent,parent={postMessage:jest.fn()};Object.defineProperty(window,'parent',{value:parent,configurable:true});
 const read=jest.spyOn(FileReader.prototype,'readAsArrayBuffer').mockImplementation(function(this:FileReader){Object.defineProperty(this,'result',{value:new ArrayBuffer(3)});this.onload?.call(this,new ProgressEvent('load') as any);});
 try{
  let done=false;const pending=persistVaultOriginal(new File(['abc'],'new.epub')).then(()=>{done=true;});await Promise.resolve();await Promise.resolve();
  const request=parent.postMessage.mock.calls[0][0];expect(done).toBe(false);expect(request.files[0].name).toBe('new.epub');
  window.dispatchEvent(new MessageEvent('message',{source:window,data:{type:'reader-center:persist-books-result',requestId:request.requestId,saved:true}}));expect(done).toBe(false);
  window.dispatchEvent(new MessageEvent('message',{source:parent as any,data:{type:'reader-center:persist-books-result',requestId:request.requestId,saved:true}}));await pending;expect(done).toBe(true);
  const failure=persistVaultOriginal(new File(['x'],'fail.epub'));await Promise.resolve();await Promise.resolve();const next=parent.postMessage.mock.calls[1][0];
  window.dispatchEvent(new MessageEvent('message',{source:parent as any,data:{type:'reader-center:persist-books-result',requestId:next.requestId,error:'磁盘写入失败'}}));await expect(failure).rejects.toThrow('磁盘写入失败');
 }finally{read.mockRestore();Object.defineProperty(window,'parent',{value:original,configurable:true});}
});
