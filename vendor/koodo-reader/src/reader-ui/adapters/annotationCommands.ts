import Note from '../../models/Note';
export interface AnnotationDraft {
  bookKey: string;
  noteKey?: string;
  quote: string;
  body: string;
  tags: string[];
  color: string;
  anchor: {
    chapter: string;
    chapterIndex: number;
    cfi: string;
    range: string;
    percentage: string;
  };
}
interface Store {
  getRecord: (key: string, table: string) => Promise<any>;
  saveRecord: (note: Note, table: string) => Promise<any>;
  updateRecord: (note: Note, table: string) => Promise<any>;
  deleteRecord: (key: string, table: string) => Promise<any>;
}
interface Context {
  bookKey: string;
  store: Store;
  rendition?: {
    removeOneNote: (key: string, index: number) => any;
    createOneNote: (note: Note, onClick?: (event: Event) => void) => any;
  };
  onClick?: (event: Event) => void;
  publishUpsert: (note: Note) => void;
  publishDelete: (note: Note) => void;
}
export function createAnnotationCommands({
  bookKey,
  store,
  rendition,
  onClick,
  publishUpsert,
  publishDelete
}: Context) {
  const get = async (key: string) => {
    const note = await store.getRecord(key, 'notes');
    if (!note || note.bookKey !== bookKey) throw new Error('批注已不存在或不属于当前图书');
    return (note as Note);
  };
  return {
    load: async (key: string): Promise<AnnotationDraft> => {
      const note = await get(key);
      return {
        bookKey,
        noteKey: note.key,
        quote: note.text,
        body: note.notes,
        tags: [...(note.tag || [])],
        color: note.color,
        anchor: {
          chapter: note.chapter,
          chapterIndex: note.chapterIndex,
          cfi: note.cfi,
          range: note.range,
          percentage: note.percentage
        }
      };
    },
    saveAnnotation: async (draft: AnnotationDraft): Promise<Note> => {
      if (draft.bookKey !== bookKey) throw new Error('图书已切换，请重新打开批注');
      const previous = draft.noteKey ? await get(draft.noteKey) : null;
      const note = previous ? {
        ...previous,
        notes: draft.body,
        tag: [...draft.tags],
        color: draft.color
      } : new Note(bookKey, draft.anchor.chapter, draft.anchor.chapterIndex, draft.quote, draft.anchor.cfi, draft.anchor.range, draft.body, draft.anchor.percentage, draft.color, [...draft.tags]);
      await (previous ? store.updateRecord(note, 'notes') : store.saveRecord(note, 'notes'));
      try {
        if (rendition) {
          if (previous) await rendition.removeOneNote(previous.key, previous.chapterIndex);
          await rendition.createOneNote(note, onClick);
        }
      } catch (error) {
        if (previous) {
          await store.updateRecord(previous, 'notes');
          try {
            await rendition?.createOneNote(previous, onClick);
          } catch {/* Persisted original remains retryable even if rendition has closed. */}
        } else await store.deleteRecord(note.key, 'notes');
        throw error;
      }
      publishUpsert(note);
      return note;
    },
    deleteAnnotation: async (key: string) => {
      const note = await get(key);
      await store.deleteRecord(key, 'notes');
      try {
        await rendition?.removeOneNote(key, note.chapterIndex);
      } catch (error) {
        await store.saveRecord(note, 'notes');
        throw error;
      }
      publishDelete(note);
    }
  };
}
export async function loadAnnotationSource(noteKey: string, store: Pick<Store, 'getRecord'>) {
  const note = await store.getRecord(noteKey, 'notes');
  if (!note || !note.bookKey) throw new Error('批注已不存在');
  const storedBook = await store.getRecord(note.bookKey, 'books');
  return {
    note: (note as Note),
    book: storedBook || {
      key: note.bookKey,
      name: '来源图书已移除',
      format: ''
    },
    sourceMissing: !storedBook
  };
}
