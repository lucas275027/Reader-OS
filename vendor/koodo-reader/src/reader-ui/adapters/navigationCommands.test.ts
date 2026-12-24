import { parseSavedLocation,createNavigationCommands,loadReadingMarks } from './navigationCommands';
declare const it:any,expect:any,jest:any;
it('accepts native locations and legacy EPUB CFIs, refuses empty or malformed anchors',()=>{
 expect(parseSavedLocation('epubcfi(/6/2!/4/2:0)')).toEqual({cfi:'epubcfi(/6/2!/4/2:0)',count:'ignore'});
 expect(parseSavedLocation(JSON.stringify({page:3,fingerprint:'pdf',percentage:0,count:2}))).toMatchObject({page:3,percentage:0,count:2});
 for(const invalid of ['','{}','bad','null','[]','{"cfi":""}'])expect(()=>parseSavedLocation(invalid)).toThrow('位置');
});
it('delegates saved anchors and search, retains history on success only and prevents cross-book navigation',async()=>{
 const rendition={getPosition:()=>({page:1}),goToPosition:jest.fn().mockRejectedValueOnce(new Error('定位失败')).mockResolvedValue(undefined),doSearch:jest.fn().mockResolvedValue([{cfi:'{}',excerpt:'<b>text</b>'}]),highlightSearchNode:jest.fn()};
 const history=jest.fn(),commands=createNavigationCommands({bookKey:'a',rendition,isCurrent:()=>true,onHistory:history,searchStyle:()=>({color:'red'})});
 const mark={bookKey:'a',cfi:JSON.stringify({chapterDocIndex:0,chapterHref:'one',keyword:'测试',cfi:'epubcfi(/6)'})};
 await expect(commands.jump(mark)).rejects.toThrow('定位失败');expect(history).not.toHaveBeenCalled();
 await commands.jump(mark,true);expect(JSON.parse(rendition.goToPosition.mock.calls[1][0])).toMatchObject({chapterDocIndex:0,chapterHref:'one',count:'ignore'});expect(history).toHaveBeenCalledWith({page:1});expect(rendition.highlightSearchNode).toHaveBeenCalledWith('测试',{color:'red'});
 await expect(commands.jump({...mark,bookKey:'b'})).rejects.toThrow('当前图书');
 const result=await commands.search('  测试  ');expect(rendition.doSearch).toHaveBeenCalledWith('测试');expect(result[0].excerpt).toBe('<b>text</b>');
});
it('loads all saved text marks for the current book and keeps thoughts available under notes', async () => {
 const marks = [
  { key: '1', bookKey: 'a', text: '普通划线', notes: '', percentage: '0.2' },
  { key: '2', bookKey: 'a', text: '带笔记的划线', notes: '我的想法', percentage: '0.4' },
  { key: '3', bookKey: 'a', text: '旧版划线', notes: 'annotation', percentage: '0.3' },
  { key: '4', bookKey: 'a', text: '', notes: '只有笔记', percentage: '0.5' },
  { key: '5', bookKey: 'b', text: '其他图书', notes: '其他笔记' },
 ];
 const store = { getRecordsByBookKey: jest.fn().mockResolvedValue(marks) };
 const highlights = await loadReadingMarks('a', 'highlights', [], store, { sort: 2, order: 1 });
 expect(highlights.map(mark => mark.key)).toEqual(['1', '3', '2']);
 expect(store.getRecordsByBookKey).toHaveBeenCalledWith('a', 'notes');
 const notes = await loadReadingMarks('a', 'notes', [], store);
 expect(notes.map(mark => mark.key)).toEqual(['4', '2']);
});
