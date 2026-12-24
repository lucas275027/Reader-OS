import {publishBookMetadata,publishLocalBookMetadata} from './bookMetadataVaultBridge';
import DatabaseService from '../storage/databaseService';
declare const it:any,expect:any,afterEach:any;
jest.mock('../storage/databaseService',()=>({__esModule:true,default:{getRecord:jest.fn(),getAllRecords:jest.fn(),updateRecord:jest.fn()}}));
jest.mock('../file/coverUtil',()=>({__esModule:true,default:{getCover:jest.fn(async b=>b.cover),blobToBase64:jest.fn()}}));
jest.mock('../file/bookUtil',()=>({__esModule:true,default:{fetchBook:jest.fn()}}));
jest.mock('./vaultOriginalBridge',()=>({persistVaultOriginal:jest.fn(async()=>{})}));
const original=window.parent;
afterEach(()=>{Object.defineProperty(window,'parent',{value:original,configurable:true});jest.clearAllMocks();});
const book:any={key:'mac',md5:'a'.repeat(32),name:'Book',author:'Author',publisher:'Pub',description:'Description',cover:'data:image/png;base64,YQ==',path:'/Mac/book.epub'};
it('waits for matching host acknowledgement and exports no device paths',async()=>{
 const parent={postMessage:jest.fn()};Object.defineProperty(window,'parent',{value:parent,configurable:true});
 let done=false;const promise=publishBookMetadata(book).then(b=>{done=true;return b;});await Promise.resolve();await Promise.resolve();
 const request=parent.postMessage.mock.calls[0][0];expect(request.fields.path).toBeUndefined();expect(request.expectedHeads).toEqual([]);expect(done).toBe(false);
 window.dispatchEvent(new MessageEvent('message',{source:window,data:{type:'reader-center:book-metadata-result',requestId:request.requestId,error:'spoof'}}));expect(done).toBe(false);
 window.dispatchEvent(new MessageEvent('message',{source:parent as any,data:{type:'reader-center:book-metadata-result',requestId:request.requestId,record:{schema:1,md5:book.md5,revision:'b'.repeat(64),parents:[],updatedAt:1,fields:request.fields}}}));
 expect((await promise).readerMetadataHeads).toEqual(['b'.repeat(64)]);
});
it('publishes only legacy local records and reports failures without claiming saved',async()=>{
 const parent={postMessage:jest.fn(request=>window.dispatchEvent(new MessageEvent('message',{source:parent as any,data:{type:'reader-center:book-metadata-result',requestId:request.requestId,error:'磁盘写入失败'}})))};
 Object.defineProperty(window,'parent',{value:parent,configurable:true});
 (DatabaseService.getAllRecords as any).mockResolvedValue([book,{...book,key:'synced',readerMetadataHeads:['c'.repeat(64)]},{...book,key:'nohash',md5:''}]);
 (DatabaseService.getRecord as any).mockResolvedValue(book);
 const message=await publishLocalBookMetadata(()=>{});expect(message).toContain('已发布 0 本');expect(message).toContain('跳过 2 本');expect(message).toContain('磁盘写入失败');expect(DatabaseService.updateRecord).not.toHaveBeenCalled();
});
it('automatically saves a legacy original then retries metadata without refreshing the shelf',async()=>{
 const BookUtil=require('../file/bookUtil').default,{persistVaultOriginal}=require('./vaultOriginalBridge');BookUtil.fetchBook.mockResolvedValue(new ArrayBuffer(3));
 let calls=0;const parent={postMessage:jest.fn(request=>{
  calls++;window.dispatchEvent(new MessageEvent('message',{source:parent as any,data:{type:'reader-center:book-metadata-result',requestId:request.requestId,...(calls===1?{error:'原书尚未保存到图书文件夹'}:{record:{schema:1,md5:book.md5,revision:'b'.repeat(64),parents:[],updatedAt:1,fields:request.fields}})}}));
 })};Object.defineProperty(window,'parent',{value:parent,configurable:true});
 expect((await publishBookMetadata(book)).readerMetadataHeads).toEqual(['b'.repeat(64)]);expect(persistVaultOriginal).toHaveBeenCalledTimes(1);expect(calls).toBe(2);
});
