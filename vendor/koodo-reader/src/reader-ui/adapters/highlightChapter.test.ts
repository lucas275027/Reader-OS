import {highlightChapterIndex} from './highlightChapter';
declare const it:any,expect:any;
it('keeps the current EPUB chapter instead of parsing the nonnumeric iframe name',()=>{expect(highlightChapterIndex('EPUB','kookit-iframe',3)).toBe(3)});
it('reads a numeric PDF frame suffix and rejects malformed or negative values',()=>{expect(highlightChapterIndex('PDF','pdf-iframe-12',3)).toBe(12);for(const id of ['kookit-iframe','pdf-iframe-NaN','pdf-iframe--2',''])expect(highlightChapterIndex('PDF',id,3)).toBe(3)});
