import {jest} from "@jest/globals";
declare const it:any;declare const expect:any;
import {projectWeReadNote,weReadMarker} from './weReadLocalNotes';
jest.mock('../storage/databaseService',()=>({__esModule:true,default:{getAllRecords:require('@jest/globals').jest.fn(),getRecord:require('@jest/globals').jest.fn(),saveRecord:require('@jest/globals').jest.fn(),updateRecord:require('@jest/globals').jest.fn()}}));
jest.mock('./readerCenterAnnotationBridge',()=>({postAnnotationUpsert:require('@jest/globals').jest.fn()}));
jest.mock('./readerStateSync',()=>({isAnnotationDeleted:require('@jest/globals').jest.fn(()=>false)}));
jest.mock('../../reader-ui/weread/weReadBridge',()=>({requestWeRead:require('@jest/globals').jest.fn()}));
const book={key:'device-key',md5:'a'.repeat(32)},remote={id:'weread-123',quote:'这是需要定位的完整原文',note:'远端想法',chapter:'章节',createdAt:1700000000000};
const location={text:'前文'+remote.quote+'后文',chapterTitle:'本地章节',chapterDocIndex:2,chapterHref:'chapter2',percentage:.2};
it('projects a unique quote and preserves local additions when the remote thought changes',async()=>{const search=jest.fn(async()=>[{cfi:JSON.stringify(location)}]);const first=await projectWeReadNote(remote,book,'remote-book',null,search);expect(first.chapterIndex).toBe(2);expect(weReadMarker(first).pending).toBe(false);const edited={...first,notes:first.notes+'\n\n我的补充'};const next=await projectWeReadNote({...remote,note:'更新的想法'},book,'remote-book',edited,search);expect(next.notes).toBe('更新的想法\n\n我的补充');expect(next.key).toBe(first.key);expect(search).toHaveBeenCalledTimes(1);expect(await projectWeReadNote({...remote,note:'更新的想法'},book,'remote-book',next,search)).toEqual(next);});
it('keeps repeated and absent quotes unlocated instead of painting the wrong passage',async()=>{for(const matches of [[],[{cfi:JSON.stringify(location)},{cfi:JSON.stringify(location)}],[{cfi:JSON.stringify({...location,text:remote.quote+remote.quote})}]]){const n=await projectWeReadNote(remote,book,'remote',null,async()=>matches);expect(weReadMarker(n).pending).toBe(true);expect(n.tag).toContain('微信读书/待定位');expect(n.text).toBe(remote.quote);}});
it('does not guess short highlights or overwrite fully edited local thoughts',async()=>{const search=jest.fn(async()=>[]);const n=await projectWeReadNote({...remote,quote:'太短'},book,'r',{notes:'全部改写的本地想法',range:JSON.stringify({readerOsWeRead:{remoteNote:'旧云端想法'}})},search);expect(search).not.toHaveBeenCalled();expect(n.notes).toBe('远端想法\n\n全部改写的本地想法');});

import {syncLocalWeRead} from './weReadLocalNotes';
import DatabaseService from '../storage/databaseService';
import {requestWeRead} from '../../reader-ui/weread/weReadBridge';
import {isAnnotationDeleted} from './readerStateSync';
it('updates idempotently, retains unrelated notes and honors local deletion tombstones',async()=>{
 const localBook={...book,format:'EPUB'},db=new Map<string,any>([['local-original',{key:'local-original',bookKey:book.key,notes:'本地原生笔记'}]]);
 (DatabaseService.getAllRecords as any).mockImplementation(async()=>[...db.values()]);(DatabaseService.getRecord as any).mockImplementation(async(k:string)=>db.get(k));
 (DatabaseService.saveRecord as any).mockImplementation(async(n:any)=>{db.set(n.key,n);});(DatabaseService.updateRecord as any).mockImplementation(async(n:any)=>{db.set(n.key,n);});
 let items=[remote];(requestWeRead as any).mockImplementation(async(c:any)=>c.action==='localLinks'?{links:[{localMd5:book.md5,bookId:'remote'}]}:{bookId:'remote',items});
 const renderer={doSearch:async()=>[{cfi:JSON.stringify(location)}]};expect((await syncLocalWeRead(localBook,renderer)).updated).toBe(1);expect((await syncLocalWeRead(localBook,renderer)).updated).toBe(0);expect(db.get('local-original').notes).toBe('本地原生笔记');
 items=[];await syncLocalWeRead(localBook,renderer);expect(db.size).toBe(2);
 db.delete('weread-local-'+book.md5+'-'+remote.id);items=[remote];(isAnnotationDeleted as any).mockReturnValue(true);expect((await syncLocalWeRead(localBook,renderer)).updated).toBe(0);expect(db.size).toBe(1);(isAnnotationDeleted as any).mockReturnValue(false);
});
it('stops before writing when the reader leaves during text matching',async()=>{let active=true;const db=new Map<string,any>();(DatabaseService.getAllRecords as any).mockImplementation(async()=>[]);(DatabaseService.getRecord as any).mockImplementation(async()=>undefined);(DatabaseService.saveRecord as any).mockImplementation(async(n:any)=>{db.set(n.key,n);});(requestWeRead as any).mockImplementation(async(c:any)=>c.action==='localLinks'?{links:[{localMd5:book.md5,bookId:'remote'}]}:{bookId:'remote',items:[remote]});const result=await syncLocalWeRead({...book,format:'EPUB'},{doSearch:async()=>{active=false;return [{cfi:JSON.stringify(location)}];}},()=>active);expect(result.updated).toBe(0);expect(db.size).toBe(0);});
