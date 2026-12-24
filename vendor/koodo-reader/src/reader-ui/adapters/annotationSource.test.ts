import { loadAnnotationSource } from './annotationCommands';
declare const it: any, expect: any, jest: any;
it('resolves the owning book from the note rather than the last-opened reader book', async () => {
  const note = {
    key: 'n',
    bookKey: 'source-book',
    text: 'quote'
  };
  const store = {
    getRecord: jest.fn(async (key: string, table: string) => table === 'notes' ? note : {
      key,
      name: 'Actual source'
    })
  };
  const source = await loadAnnotationSource('n', store);
  expect(source.book.key).toBe('source-book');
  expect(store.getRecord).toHaveBeenCalledWith('source-book', 'books');
});
it('can retain an orphaned annotation without inventing another source book', async () => {
  const store = {
    getRecord: jest.fn(async (_key: string, table: string) => table === 'notes' ? {
      key: 'n',
      bookKey: 'gone'
    } : null)
  };
  const source = await loadAnnotationSource('n', store);
  expect(source.book.key).toBe('gone');
  expect(source.sourceMissing).toBe(true);
});
