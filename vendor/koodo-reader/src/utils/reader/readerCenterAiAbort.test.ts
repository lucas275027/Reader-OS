import {requestReaderCenterAiStatus} from './readerCenterHostBridge';
declare const it:any,expect:any,jest:any;
it('removes message listeners and timeout when the panel aborts its host request',async()=>{
 const target=new EventTarget(),add=jest.spyOn(target,'addEventListener'),remove=jest.spyOn(target,'removeEventListener'),controller=new AbortController(),parent={postMessage:jest.fn()};
 const pending=requestReaderCenterAiStatus({parentWindow:parent,messageTarget:target,signal:controller.signal} as any);
 controller.abort();await expect(pending).rejects.toThrow('已取消');expect(remove).toHaveBeenCalledWith('message',add.mock.calls[0][1]);
 const aborted=new AbortController();aborted.abort();await expect(requestReaderCenterAiStatus({parentWindow:parent,messageTarget:target,signal:aborted.signal} as any)).rejects.toThrow('已取消');expect(parent.postMessage).toHaveBeenCalledTimes(1);
});
