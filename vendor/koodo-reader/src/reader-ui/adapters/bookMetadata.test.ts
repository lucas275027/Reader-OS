import { saveBookMetadata } from './bookMetadata';
declare const jest: any, it: any, expect: any;
const book: any = {
  key: 'book',
  name: 'Before',
  author: 'Author',
  publisher: 'Pub',
  description: '',
  cover: 'old-cover',
  path: 'original.epub',
  md5: 'hash',
  format: 'EPUB',
  customField: 'preserve'
};
it('edits metadata without mutating the source or replacing the book identity', async () => {
  const save = jest.fn(async () => {}),
    cover = jest.fn(async () => {});
  const result = await saveBookMetadata(book, {
    name: ' After ',
    author: 'New',
    publisher: 'Publisher',
    description: 'Description',
    path: 'original.epub'
  }, {
    save,
    saveCover: cover,
    downloadCover: jest.fn()
  });
  expect(book.name).toBe('Before');
  expect(result).toMatchObject({
    key: 'book',
    name: 'After',
    md5: 'hash',
    customField: 'preserve',
    path: 'original.epub'
  });
  expect(save).toHaveBeenCalledWith(result);
  expect(cover).not.toHaveBeenCalled();
});
it('rejects a failed cover request before writing book data', async () => {
  const save = jest.fn(async () => {});
  await expect(saveBookMetadata(book, {
    ...book,
    cover: 'https://example.com/cover.png'
  }, {
    save,
    saveCover: jest.fn(),
    downloadCover: async () => {
      throw new Error('network failed');
    }
  })).rejects.toThrow('network failed');
  expect(save).not.toHaveBeenCalled();
  expect(book.cover).toBe('old-cover');
});
it('does not claim success on persistence failure or accept an empty title', async () => {
  const save = jest.fn(async () => {
    throw new Error('disk denied');
  });
  await expect(saveBookMetadata(book, {
    ...book,
    name: 'New'
  }, {
    save,
    saveCover: jest.fn(),
    downloadCover: jest.fn()
  })).rejects.toThrow('disk denied');
  await expect(saveBookMetadata(book, {
    ...book,
    name: ' '
  }, {
    save,
    saveCover: jest.fn(),
    downloadCover: jest.fn()
  })).rejects.toThrow('书名');
  expect(book.name).toBe('Before');
});
it('keeps local data unchanged when Vault rejects a stale or failed publish', async()=>{
 const save=jest.fn(),cover=jest.fn();
 await expect(saveBookMetadata(book,{...book,name:'Draft',cover:'data:image/png;base64,YQ=='},{save,saveCover:cover,downloadCover:jest.fn(),publish:async()=>{throw Error('请刷新书架');}})).rejects.toThrow('刷新');
 expect(save).not.toHaveBeenCalled();expect(cover).not.toHaveBeenCalled();expect(book.name).toBe('Before');
});
it('persists the Vault receipt with the accepted metadata',async()=>{
 const save=jest.fn();const result:any=await saveBookMetadata(book,{...book,name:'New'},{save,saveCover:jest.fn(),downloadCover:jest.fn(),publish:async b=>({...b,readerMetadataHeads:['revision']})});
 expect(result.readerMetadataHeads).toEqual(['revision']);expect(save).toHaveBeenCalledWith(result);
});
it('saves independent book classifications and preserves the source',async()=>{
 const result=await saveBookMetadata(book,{...book,tags:['系统思考']},{save:async()=>{},saveCover:async()=>{},downloadCover:async()=>''});
 expect(result.tags).toEqual(['系统思考']);expect(book.tags).toBeUndefined();
 await expect(saveBookMetadata(book,{...book,tags:['bad tag']},{save:async()=>{},saveCover:async()=>{},downloadCover:async()=>''})).rejects.toThrow('分类标签');
});
it('saves one manual primary category independently from supplemental tags',async()=>{
 const services:any={save:jest.fn(async()=>{}),saveCover:jest.fn(),downloadCover:jest.fn()};const result=await saveBookMetadata({...book,tags:['系统思考']},{...book,primaryCategory:'经济与商业',categorySource:'manual'} as any,services);expect(result).toMatchObject({primaryCategory:'经济与商业',categorySource:'manual',tags:['系统思考']});await expect(saveBookMetadata(book,{...book,primaryCategory:'二级/其他'} as any,services)).rejects.toThrow();
});
