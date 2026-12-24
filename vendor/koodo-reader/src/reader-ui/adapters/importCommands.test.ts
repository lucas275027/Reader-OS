import { importFileBatch, ImportBatchError, importUiFile } from './importCommands';
declare const it: any, expect: any, jest: any;
it('retains the failed and unprocessed files after a partial import failure', async () => {
  const files = [new File(['a'], 'a.epub'), new File(['b'], 'b.epub'), new File(['c'], 'c.epub')],
    run = jest.fn(async (file: File) => {
      if (file.name === 'b.epub') throw Error('quota exceeded');
    });
  try {
    await importFileBatch(files, run);
    throw Error('expected failure');
  } catch (error) {
    expect(error).toBeInstanceOf(ImportBatchError);
    expect((error as ImportBatchError).completed).toEqual([files[0]]);
    expect((error as Error).message).toContain('quota exceeded');
    expect(run).toHaveBeenCalledTimes(2);
  }
});
it('serializes the original file objects without rewriting paths or identities', async () => {
  const file = new File(['content'], 'book.epub');
  Object.defineProperty(file, 'path', {
    value: '/synthetic/book.epub'
  });
  const run = jest.fn(async () => {});
  expect(await importFileBatch([file], run)).toEqual([file]);
  expect(run).toHaveBeenCalledWith(file);
  expect((file as any).path).toBe('/synthetic/book.epub');
});
it('does not acknowledge a swallowed importer failure when no book reached the existing store', async () => {
  const file = new File(['x'], 'book.epub'),
    services = {
      formats: ['.epub'],
      run: jest.fn(async () => {}),
      hash: jest.fn(async () => 'hash'),
      find: jest.fn(async () => null)
    };
  await expect(importUiFile(file, services)).rejects.toThrow('尚未成功入库');
  expect(services.run).toHaveBeenCalledWith(file);
  expect((file as any).readerCenterImportSource).toBe('ui-task');
});
it('retains an existing duplicate identity and validates formats before touching the importer', async () => {
  const services = {
    formats: ['.epub'],
    run: jest.fn(async () => {}),
    hash: jest.fn(async () => 'hash'),
    find: jest.fn(async () => ({
      key: 'existing-book'
    }))
  };
  await importUiFile(new File(['x'], 'book.epub'), services);
  expect(services.find).toHaveBeenCalledWith('hash');
  services.run.mockClear();
  await expect(importUiFile(new File(['x'], 'unsupported.exe'), services)).rejects.toThrow('不支持');
  expect(services.run).not.toHaveBeenCalled();
});

it('does not create a local shelf entry if the Vault original write fails',async()=>{
 const persist=jest.spyOn(require('../../utils/reader/vaultOriginalBridge'),'persistVaultOriginal').mockRejectedValueOnce(new Error('磁盘已满'));
 const services={formats:['.epub'],run:jest.fn(),hash:jest.fn(),find:jest.fn()};
 await expect(importUiFile(new File(['abc'],'book.epub'),services)).rejects.toThrow('磁盘已满');
 expect(services.run).not.toHaveBeenCalled();persist.mockRestore();
});

it('clears a deletion exclusion only after an explicit import is verified in the store',async()=>{
 const services={formats:['.epub'],run:jest.fn(async()=>{}),hash:jest.fn(async()=>'a'.repeat(32)),find:jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({key:'restored'}),onImported:jest.fn()};
 const file=new File(['abc'],'book.epub');
 await expect(importUiFile(file,services)).rejects.toThrow('尚未成功入库');expect(services.onImported).not.toHaveBeenCalled();
 await importUiFile(file,services);expect(services.onImported).toHaveBeenCalledWith('a'.repeat(32));
});
