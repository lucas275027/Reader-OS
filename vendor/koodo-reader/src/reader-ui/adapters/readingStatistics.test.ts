import {countBookCharacters,remainingCharacters,chapterPagesLeft,pagePreview,characterCount} from './readingStatistics';
declare const it:any,expect:any;
it('uses pagination offsets for preview and remaining pages, without guessing from percentage',()=>{
 const map={chapterPages:[2,0,5],chapterOffsets:[0,2,2],totalPage:7};
 expect(pagePreview(map,3,[{label:'引言'},{},{label:'正文'}])).toBe('正文');
 expect(chapterPagesLeft(map,2,5)).toBe(2);
 expect(chapterPagesLeft(map,0,5)).toBeNull();expect(chapterPagesLeft(undefined,0,1)).toBeNull();
});
it('counts actual non-whitespace content, caches totals and locates remaining by text anchor',async()=>{
 const rendition={getChapterDoc:()=>[{text:'<p>甲乙</p><script>ignore</script>'},{text:'<p>丙 丁 戊😀</p>'}],getPosition:()=>({chapterDocIndex:'1',text:'丁 戊😀',percentage:0})};
 const signal=new AbortController().signal,counts=await countBookCharacters(rendition,signal);
 expect(counts.total).toBe(6);expect(characterCount('😀')).toBe(1);
 expect(await remainingCharacters(rendition,counts,signal)).toEqual({chapter:3,book:3});
 expect(await countBookCharacters(rendition,signal)).toBe(counts);
});
it('does not fabricate remaining counts for ambiguous anchors and cancels abandoned jobs',async()=>{
 const rendition={getChapterDoc:()=>[{text:'<p>重复 重复</p>'}],getPosition:()=>({chapterDocIndex:'0',text:'重复'})};
 const counts=await countBookCharacters(rendition,new AbortController().signal);
 expect(await remainingCharacters(rendition,counts,new AbortController().signal)).toBeNull();
 const controller=new AbortController();controller.abort();
 await expect(countBookCharacters({...rendition},controller.signal)).rejects.toMatchObject({name:'AbortError'});
});

it('uses a plain chapter document without loading image assets for EPUB counts',async()=>{
 let loads=0;const rendition={getChapterDoc:()=>[{text:{createDocument:async()=>new DOMParser().parseFromString('<p>正文</p><img src="cover.png">','text/html'),load:()=>{loads++;throw Error('must not load');}}}]};
 expect((await countBookCharacters(rendition,new AbortController().signal)).total).toBe(2);expect(loads).toBe(0);
});
it('never loads native PDF or comic resources to fabricate zero text counts',async()=>{
 let loaded=false;const rendition={getChapterDoc:()=>{loaded=true;return [{text:{load:()=>''}}];}};
 await expect(countBookCharacters(rendition,new AbortController().signal,'CBZ')).rejects.toThrow('暂不提供');
 await expect(countBookCharacters(rendition,new AbortController().signal,'PDF')).rejects.toThrow('暂不提供');expect(loaded).toBe(false);
});
