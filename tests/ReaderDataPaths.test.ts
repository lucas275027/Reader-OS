import { describe, it, expect } from 'vitest';
import { normalizeReaderDataFolder, readerDataPaths, folderAncestors } from '../src/storage/ReaderDataPaths';
import { moveReaderData } from '../src/storage/MoveReaderData';
import { isBookInBooksFolder } from '../src/import/VaultBookImport';

describe('vault-relative reading data', () => {
  it('derives all data paths from the same nested root', () => {
    const paths = readerDataPaths('30 Resources/Reader Center');
    expect(paths.books).toBe('30 Resources/Reader Center/Books');
    expect(paths.annotations).toBe('30 Resources/Reader Center/Annotations');
    expect(paths.state).toBe('30 Resources/Reader Center/Sync/Reader State');
    expect(isBookInBooksFolder(`${paths.books}/test.epub`, paths.root)).toBe(true);
    expect(isBookInBooksFolder('Reader Center/Books/test.epub', paths.root)).toBe(false);
    expect(folderAncestors(paths.books)).toEqual(['30 Resources', paths.root, paths.books]);
    expect(readerDataPaths().root).toBe('Reader Center');
  });
  it.each(['/Users/me/books', 'C:\\books', '../books', 'a/../books', '.obsidian/books', 'a/.git', '~home/books', '', 'a//b'])('rejects non-vault paths: %s', value => {
    expect(() => normalizeReaderDataFolder(value)).toThrow();
  });
  function fixture(failSave = false) {
    const paths = new Set(['Reader Center']);
    let root = 'Reader Center';
    const io = {
      exists: (path: string) => paths.has(path),
      createFolder: async (path: string) => { paths.add(path); },
      rename: async (from: string, to: string) => { paths.delete(from); paths.add(to); },
      saveRoot: async (value: string) => { if (failSave) throw new Error('disk full'); root = value; },
    };
    return { paths, io, root: () => root };
  }
  it('moves without merging and persists the destination', async () => {
    const f = fixture();
    await moveReaderData('Reader Center', '30 Resources/Reader Center', f.io);
    expect(f.paths.has('Reader Center')).toBe(false);
    expect(f.paths.has('30 Resources/Reader Center')).toBe(true);
    expect(f.root()).toBe('30 Resources/Reader Center');
  });
  it('restores the original folder when config persistence fails', async () => {
    const f = fixture(true);
    await expect(moveReaderData('Reader Center', '30 Resources/Reader Center', f.io)).rejects.toThrow('disk full');
    expect(f.paths.has('Reader Center')).toBe(true);
    expect(f.paths.has('30 Resources/Reader Center')).toBe(false);
    expect(f.root()).toBe('Reader Center');
  });
  it('rejects existing, ancestor and descendant destinations before moving', async () => {
    const f = fixture(); f.paths.add('Existing');
    for (const target of ['Existing', 'Reader Center/Child', 'reader center']) {
      await expect(moveReaderData('Reader Center', target, f.io)).rejects.toThrow();
      expect(f.paths.has('Reader Center')).toBe(true);
    }
  });
});
