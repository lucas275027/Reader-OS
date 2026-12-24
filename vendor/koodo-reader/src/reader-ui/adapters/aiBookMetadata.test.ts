import {parseAiBookMetadata,fillMissingBookMetadata} from './aiBookMetadata';
declare const it:any,expect:any;
it('only accepts bounded metadata strings and fills empty fields without overwriting user edits',()=>{
 const result=parseAiBookMetadata('```json\n{"name":"另一本书","author":"作者","publisher":"出版社","description":"简介","cover":"https://invalid.test/","path":"/bad"}\n```');
 expect((result as any).cover).toBeUndefined();expect((result as any).path).toBeUndefined();
 const draft:any={name:'原书名',author:'已编辑作者',publisher:'',description:'',cover:'原封面',path:'原路径'};
 expect(fillMissingBookMetadata(draft,result)).toEqual({...draft,publisher:'出版社',description:'简介'});
 expect(()=>parseAiBookMetadata('这是一段没有JSON的回答')).toThrow();
 expect(parseAiBookMetadata('{"author":null,"publisher":123}')).toEqual({});
});
