import { selectNativeImportFiles, materializeNativeImportFile } from './nativeImportFiles';
declare const it: any, expect: any, jest: any;
it('selects a large native file as metadata and reads it only after confirmation', async () => {
  const read = jest.fn(async () => new Uint8Array([1, 2, 3]));
  const driver = {
    choose: async () => ['/synthetic/large.epub'],
    formats: ['.epub'],
    fs: {
      readdir: async () => [],
      stat: async () => ({
        size: 900000000,
        mtimeMs: 1
      })
    },
    path: {
      join: (...parts) => parts.join('/'),
      basename: path => path.split('/').pop()!
    }
  };
  const [selected] = await selectNativeImportFiles(false, driver);
  expect(selected.size).toBe(900000000);
  expect(read).not.toHaveBeenCalled();
  const file = await materializeNativeImportFile(selected, read);
  expect(read).toHaveBeenCalledWith('/synthetic/large.epub');
  expect(file.size).toBe(3);
  expect((file as any).path).toBe('/synthetic/large.epub');
});
it('keeps ordinary browser File objects unchanged', async () => {
  const file = new File(['content'], 'browser.epub'),
    read = jest.fn();
  expect(await materializeNativeImportFile(file, read)).toBe(file);
  expect(read).not.toHaveBeenCalled();
});
