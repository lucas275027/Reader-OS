import { executeBatchExport } from './batchCommands';
declare const jest: any, it: any, expect: any;
const books: any[] = [{
  key: 'a'
}, {
  key: 'b'
}];
it('exports only selected note records with original book identities and format', async () => {
  const notes: any[] = [{
    key: 'n',
    bookKey: 'a',
    notes: 'thought'
  }, {
    key: 'h',
    bookKey: 'b',
    notes: ''
  }];
  const out = jest.fn(async () => {});
  await executeBatchExport(['a', 'b'], {
    kind: 'notes',
    format: 'md'
  }, {
    books: async keys => books,
    notes: async () => notes,
    words: async () => [],
    exportBooks: jest.fn(),
    exportNotes: out,
    exportHighlights: jest.fn(),
    exportDictionary: jest.fn()
  });
  expect(out).toHaveBeenCalledWith([notes[0]], books, 'md');
});
it('propagates asynchronous exporter failures and rejects empty exports', async () => {
  const service: any = {
    books: async () => books,
    notes: async () => [],
    words: async () => [],
    exportBooks: async () => {
      throw new Error('write failed');
    },
    exportNotes: jest.fn(),
    exportHighlights: jest.fn(),
    exportDictionary: jest.fn()
  };
  await expect(executeBatchExport(['a'], {
    kind: 'original'
  }, service)).rejects.toThrow('write failed');
  await expect(executeBatchExport(['a'], {
    kind: 'notes',
    format: 'md'
  }, service)).rejects.toThrow('为空');
});
