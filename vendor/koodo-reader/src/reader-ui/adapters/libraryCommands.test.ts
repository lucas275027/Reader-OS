import { createLibraryCommands, BookCommand, commandIds } from './libraryCommands';
declare const describe: any, it: any, expect: any, jest: any;
describe('book command compatibility', () => {
  it('dispatches every preserved command with the bound book and exact payload', async () => {
    const calls: any[] = [];
    const dispatch = createLibraryCommands('book-a', (key, id, payload) => {
      calls.push([key, id, payload]);
    });
    for (const id of commandIds) await dispatch.executeBookCommand(id, id === 'export' ? {
      kind: 'notes',
      format: 'md'
    } : undefined);
    expect(calls.map(c => c[1])).toEqual(commandIds);
    expect(calls.every(c => c[0] === 'book-a')).toBe(true);
    expect(calls.find(c => c[1] === 'export')[2]).toEqual({
      kind: 'notes',
      format: 'md'
    });
  });
  it('rejects unknown commands and invalid export formats before any side effect', async () => {
    const callback = jest.fn();
    const dispatch = createLibraryCommands('book-a', callback);
    await expect(dispatch.executeBookCommand(('unknown' as BookCommand))).rejects.toThrow();
    await expect(dispatch.executeBookCommand('export', {
      kind: 'notes',
      format: ('exe' as any)
    })).rejects.toThrow();
    expect(callback).not.toHaveBeenCalled();
  });
  it('propagates service failures rather than returning false success', async () => {
    const dispatch = createLibraryCommands('book-a', async () => {
      throw new Error('Clipboard unavailable');
    });
    await expect(dispatch.executeBookCommand('copy-link')).rejects.toThrow('Clipboard unavailable');
  });
  it('requires an export kind and does not allow note formats to silently export the original file', async () => {
    const callback = jest.fn();
    const dispatch = createLibraryCommands('book-a', callback);
    await expect(dispatch.executeBookCommand('export')).rejects.toThrow();
    await expect(dispatch.executeBookCommand('export', {
      kind: 'notes'
    })).rejects.toThrow();
    expect(callback).not.toHaveBeenCalled();
  });
});
