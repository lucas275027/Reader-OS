import { createAnnotationCommands, AnnotationDraft } from './annotationCommands';
import Note from '../../models/Note';
declare const describe: any, it: any, expect: any, jest: any;
function fixture() {
  const records = new Map<string, Note>();
  const events: string[] = [];
  const old = new Note('book-a', 'Chapter', 0, 'original quote', 'cfi', 'range', 'old body', '.4', 'background-#ff0', ['one']);
  old.key = 'note-a';
  records.set(old.key, old);
  const render = {
    removeOneNote: jest.fn(async () => {
      events.push('remove');
    }),
    createOneNote: jest.fn(async () => {
      events.push('render');
    })
  };
  const store = {
    getRecord: jest.fn(async (k: string) => records.get(k)),
    saveRecord: jest.fn(async (n: Note) => {
      records.set(n.key, n);
      events.push('save');
    }),
    updateRecord: jest.fn(async (n: Note) => {
      records.set(n.key, n);
      events.push('update');
    }),
    deleteRecord: jest.fn(async (k: string) => {
      records.delete(k);
      events.push('delete');
    })
  };
  const publish = jest.fn(() => {
    events.push('publish');
  });
  return {
    records,
    old,
    store,
    render,
    publish,
    events,
    api: createAnnotationCommands({
      bookKey: 'book-a',
      store,
      rendition: render,
      publishUpsert: publish,
      publishDelete: publish
    })
  };
}
const draft: AnnotationDraft = {
  bookKey: 'book-a',
  noteKey: 'note-a',
  quote: 'original quote',
  body: 'new body',
  tags: ['one', 'two'],
  color: 'underline-#ff0',
  anchor: {
    chapter: 'Chapter',
    chapterIndex: 0,
    cfi: 'cfi',
    range: 'range',
    percentage: '.4'
  }
};
describe('annotation data and engine compatibility', () => {
  it('updates and reopens an existing note without changing ID, source or anchor', async () => {
    const f = fixture();
    await f.api.saveAnnotation(draft);
    const reopened = await f.api.load('note-a');
    expect(reopened.body).toBe('new body');
    expect(reopened.tags).toEqual(['one', 'two']);
    expect(f.records.get('note-a')?.cfi).toBe('cfi');
    expect(f.records.get('note-a')?.key).toBe('note-a');
    expect(f.events).toEqual(['update', 'remove', 'render', 'publish']);
  });
  it('creates a new annotation on the captured range and publishes only after render', async () => {
    const f = fixture();
    const saved = await f.api.saveAnnotation({
      ...draft,
      noteKey: undefined
    });
    expect(saved.range).toBe('range');
    expect(saved.text).toBe('original quote');
    expect(saved.bookKey).toBe('book-a');
    expect(f.events).toEqual(['save', 'render', 'publish']);
  });
  it('keeps stored data and does not publish if a save fails', async () => {
    const f = fixture();
    f.store.updateRecord.mockRejectedValueOnce(new Error('Disk full'));
    await expect(f.api.saveAnnotation(draft)).rejects.toThrow('Disk full');
    expect(f.records.get('note-a')?.notes).toBe('old body');
    expect(f.publish).not.toHaveBeenCalled();
  });
  it('rolls back an existing note when the renderer rejects and keeps it retryable', async () => {
    const f = fixture();
    f.render.createOneNote.mockRejectedValueOnce(new Error('Closed renderer'));
    await expect(f.api.saveAnnotation(draft)).rejects.toThrow();
    expect(f.records.get('note-a')?.notes).toBe('old body');
    expect(f.publish).not.toHaveBeenCalled();
    await f.api.saveAnnotation(draft);
    expect(f.records.get('note-a')?.notes).toBe('new body');
  });
  it('does not duplicate new annotations if rendering fails before a retry', async () => {
    const f = fixture();
    f.render.createOneNote.mockRejectedValueOnce(new Error('Closed renderer'));
    await expect(f.api.saveAnnotation({
      ...draft,
      noteKey: undefined
    })).rejects.toThrow();
    expect(f.records.size).toBe(1);
    expect(f.publish).not.toHaveBeenCalled();
  });
  it('rejects another book or a deleted note instead of writing to the wrong record', async () => {
    const f = fixture();
    await expect(f.api.saveAnnotation({
      ...draft,
      bookKey: 'book-b'
    })).rejects.toThrow();
    await expect(f.api.saveAnnotation({
      ...draft,
      noteKey: 'gone'
    })).rejects.toThrow();
    expect(f.events).toEqual([]);
  });
  it('deletes using the original annotation identity and source notification', async () => {
    const f = fixture();
    await f.api.deleteAnnotation('note-a');
    expect(f.records.has('note-a')).toBe(false);
    expect(f.events).toEqual(['delete', 'remove', 'publish']);
  });
});
