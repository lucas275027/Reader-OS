import type Book from '../../models/Book';
import type Note from '../../models/Note';
import type { BookCommandPayload } from './libraryCommands';
interface Services {
  books: (keys: string[]) => Promise<Book[]>;
  notes: (keys: string[]) => Promise<Note[]>;
  words: (keys: string[]) => Promise<any[]>;
  exportBooks: (books: Book[]) => any;
  exportNotes: (notes: Note[], books: Book[], format: any) => any;
  exportHighlights: (notes: Note[], books: Book[], format: any) => any;
  exportDictionary: (words: any[], books: Book[]) => any;
}
export async function executeBatchExport(keys: string[], payload: BookCommandPayload, service: Services) {
  const unique = Array.from(new Set(keys.filter(Boolean)));
  if (!unique.length) throw new Error('请先选择图书');
  const books = await service.books(unique);
  if (!books.length) throw new Error('导出数据为空');
  if (payload.kind === 'original') {
    await service.exportBooks(books);
    return;
  }
  if (payload.kind === 'dictionary') {
    const words = await service.words(unique);
    if (!words.length) throw new Error('导出数据为空');
    await service.exportDictionary(words, books);
    return;
  }
  if (payload.kind !== 'notes' && payload.kind !== 'highlights') throw new Error('请选择支持的批量导出内容');
  if (!payload.format || !['csv', 'md', 'txt', 'html', 'pdf'].includes(payload.format)) throw new Error('请选择导出格式');
  const notes = (await service.notes(unique)).filter(note => payload.kind === 'notes' ? !!note.notes && note.notes !== 'annotation' : note.notes === '');
  if (!notes.length) throw new Error('导出数据为空');
  await (payload.kind === 'notes' ? service.exportNotes(notes, books, payload.format) : service.exportHighlights(notes, books, payload.format));
}
