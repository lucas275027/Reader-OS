declare const describe:any,it:any,expect:any;
import {applyMetadataSnapshot, metadataFields, stampMetadata} from './bookMetadataSync';
const md5='a'.repeat(32), revision='b'.repeat(64);
const fields={name:'新书名',author:'新作者',publisher:'出版社',description:'新简介',cover:'data:image/png;base64,YQ=='};
const record={schema:1 as const,md5,revision,parents:[],updatedAt:1,fields};
describe('cross-device metadata application',()=>{
 it('matches MD5, retaining device keys, paths, progress and old local metadata',()=>{const book:any={key:'windows-key',md5,path:'C:/book.epub',percentage:0.4,name:'旧书名',cover:'old'};const result=applyMetadataSnapshot([book,{...book,key:'other',md5:'c'.repeat(32)}],{md5,heads:[record]});expect(result[0]).toMatchObject({...fields,key:'windows-key',path:'C:/book.epub',percentage:0.4,readerMetadataHeads:[revision]});expect(result[0].readerMetadataBackup.name).toBe('旧书名');expect(result[1].name).toBe('旧书名');});
 it('retains local content on concurrent heads, and stamps explicit merge',()=>{const book:any={key:'mac',md5,name:'本机草稿'};const other={...record,revision:'c'.repeat(64),fields:{...fields,name:'另一版本'}};const next=applyMetadataSnapshot([book],{md5,heads:[record,other]})[0];expect(next.name).toBe('本机草稿');expect(next.readerMetadataConflicts).toHaveLength(2);expect(stampMetadata(next,record).readerMetadataConflicts).toEqual([]);});
 it('ignores empty snapshots and rejects invalid fields before writes',()=>{const book:any={key:'x',md5};expect(applyMetadataSnapshot([book],{md5,heads:[]})[0]).toBe(book);expect(()=>applyMetadataSnapshot([book],{md5,heads:[{...record,fields:{...fields,cover:'file:///mac.png'}}]})).toThrow();});
 it('never exports device paths in metadata fields',()=>{expect(metadataFields({...fields,path:'/Mac/Book',key:'mac'})).toEqual(fields);});
});
