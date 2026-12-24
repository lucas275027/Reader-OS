declare const test: any, expect: any;
import { selectNativeBooks } from "./nativeLibraryModel";
const books: any[] = [{key:'a',name:'中文 Long Title',author:'作者'}, {key:'b',name:'Second',author:'Marc'}, {key:'c',name:'Third',author:''}, {key:'d',name:'Fourth',author:''}];
const locations = {a:{percentage:0}, b:{percentage:.15}, c:{percentage:'bad'}, d:{percentage:1}};
test('reading and completed filters never treat unknown or untouched progress as in progress',()=>{
 expect(selectNativeBooks(books,'','reading','library',locations,[],[]).map(b=>b.key)).toEqual(['b']);
 expect(selectNativeBooks(books,'','finished','library',locations,[],[]).map(b=>b.key)).toEqual(['d']);
});
test('search, favorite and recent order compose without changing source records',()=>{
 expect(selectNativeBooks(books,'marc','all','favorite',locations,[],['b']).map(b=>b.key)).toEqual(['b']);
 expect(selectNativeBooks(books,'','all','recent',locations,['c','a','missing'],[]).map(b=>b.key)).toEqual(['c','a']);
 expect(books[0].key).toBe('a');
});
import { resolveNativeBooks } from './nativeLibraryModel';
test('hydrates Redux key-only records from the database while retaining library order',()=>{
 const hydrated=resolveNativeBooks([{key:'b'},{key:'a'},{key:'missing'}],books);
 expect(hydrated.map(book=>book.name)).toEqual(['Second','中文 Long Title']);
});
import { toggleNativeSelection } from './nativeLibraryModel';
test('batch selection toggles without dropping other selections',()=>{
 expect(toggleNativeSelection(['a'],'b')).toEqual(['a','b']);
 expect(toggleNativeSelection(['a','b'],'a')).toEqual(['b']);
});
test('pinned books lead the library while recent reading keeps its chronology',()=>{
 expect(selectNativeBooks(books,'','all','library',locations,[],[],['c']).map(b=>b.key)).toEqual(['c','a','b','d']);
 expect(selectNativeBooks(books,'','all','recent',locations,['a','c'],[],['c']).map(b=>b.key)).toEqual(['a','c']);
});
test('reading status uses the stored fraction rather than the rounded display percent',()=>{
 const nearEdges={a:{percentage:.001},b:{percentage:.999},c:{percentage:1},d:{percentage:'invalid'}};
 expect(selectNativeBooks(books,'','reading','library',nearEdges,[],[]).map(b=>b.key)).toEqual(['a','b']);
 expect(selectNativeBooks(books,'','finished','library',nearEdges,[],[]).map(b=>b.key)).toEqual(['c']);
});

test('finds classification and tags, including hash-prefixed tags, while respecting reading scope',()=>{
 const records:any[]=[{key:'a',name:'A',author:'作者',primaryCategory:'思维与战略',tags:['系统思考']},{key:'b',name:'B',author:'Other',tags:[]}];
 expect(selectNativeBooks(records,'系统思考','all','library',{},[],[]).map(b=>b.key)).toEqual(['a']);
 expect(selectNativeBooks(records,'#系统思考','all','library',{},[],[]).map(b=>b.key)).toEqual(['a']);
 expect(selectNativeBooks(records,'思维与战略','all','library',{},[],[]).map(b=>b.key)).toEqual(['a']);
 expect(selectNativeBooks(records,'未分类','all','library',{},[],[]).map(b=>b.key)).toEqual(['b']);
 expect(selectNativeBooks(records,'系统思考','all','favorite',{},[],['b'])).toEqual([]);
});
