import {parseBookTags,bookMatchesTag,bookTagOptions,bookTagSuggestions} from './bookTags';
declare const it:any,expect:any;
it('normalizes classifications and rejects tags Obsidian cannot index',()=>{
 expect(parseBookTags('#系统思考，经济/制度, 系统思考')).toEqual(['系统思考','经济/制度']);
 expect(()=>parseBookTags('bad tag')).toThrow();expect(()=>parseBookTags('123')).toThrow();expect(()=>parseBookTags('a//b')).toThrow();
});
it('supports parent categories, untagged books and deterministic counts',()=>{
 const books=[{tags:['经济/制度','经济/制度']},{tags:['经济/金融']},{tags:[]}];
 expect(bookMatchesTag(books[0],'经济')).toBe(true);expect(bookMatchesTag(books[0],'经济学')).toBe(false);expect(bookMatchesTag(books[2],':untagged')).toBe(true);
 expect(bookTagOptions(books)).toEqual([{tag:'经济',count:2},{tag:'经济/制度',count:1},{tag:'经济/金融',count:1}]);
});
it('does not confuse valid underscore tags with navigation choices or depend on device locale',()=>{
 expect(bookMatchesTag({tags:['__untagged']},'__untagged')).toBe(true);
 expect(bookMatchesTag({tags:['__untagged']},':untagged')).toBe(false);
 expect(parseBookTags('I,ı')).toEqual(['I','ı']);
});

it('offers only authored existing tags with exact per-book use counts',()=>{expect(bookTagSuggestions([{tags:['经济']},{tags:['经济/制度']},{tags:['经济/制度']}])).toEqual([{tag:'经济/制度',count:2},{tag:'经济',count:1}]);});
