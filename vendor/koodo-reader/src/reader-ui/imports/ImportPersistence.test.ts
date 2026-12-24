import { ImportLocal } from '../../components/importLocal/component';
import BookUtil from '../../utils/file/bookUtil';
import DatabaseService from '../../utils/storage/databaseService';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
declare const it: any, expect: any, jest: any;
jest.mock('../../assets/lib/kookit.min', () => ({
  BookHelper: {}
}));
jest.mock('../../assets/lib/kookit-extra-browser.min', () => {
  const m = require('@jest/globals').jest;
  return {
    ConfigService: {
      getReaderConfig: () => '',
      getItem: () => '',
      setListConfig: m.fn(),
      setMapConfig: m.fn()
    }
  };
});
jest.mock('react-device-detect', () => ({
  isElectron: false
}));
jest.mock('../../utils/file/bookUtil', () => {
  const m = require('@jest/globals').jest;
  return {
    __esModule: true,
    default: {
      addBook: m.fn()
    }
  };
});
jest.mock('../../utils/file/coverUtil', () => ({
  __esModule: true,
  default: {
    addCover: async () => {}
  }
}));
jest.mock('../../utils/storage/databaseService', () => {
  const m = require('@jest/globals').jest;
  return {
    __esModule: true,
    default: {
      saveRecord: m.fn()
    }
  };
});
jest.mock('../../utils/common', () => ({
  supportedFormats: ['.epub']
}));
jest.mock('./ImportWorkspace', () => ({
  ImportWorkspace: () => null
}));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    loading: () => {},
    success: () => {},
    error: () => {},
    dismiss: () => {}
  }
}));
it('propagates file and record write failures without publishing a phantom current book or recents', async () => {
  const publish = jest.fn(),
    refresh = jest.fn();
  const controller = new ImportLocal(({
      t: (s: string) => s,
      handleReadingBook: publish,
      handleFetchBooks: refresh
    } as any)),
    book = ({
      key: 'new-book',
      name: 'Synthetic',
      format: 'EPUB'
    } as any);
  (BookUtil.addBook as any).mockRejectedValueOnce(Error('disk denied')).mockResolvedValueOnce(undefined);
  (DatabaseService.saveRecord as any).mockRejectedValueOnce(Error('database denied'));
  await expect(controller.handleAddBook(book, new ArrayBuffer(1))).rejects.toThrow('disk denied');
  await expect(controller.handleAddBook(book, new ArrayBuffer(1))).rejects.toThrow('database denied');
  expect(publish).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(ConfigService.setListConfig).not.toHaveBeenCalled();
});
it('background Vault imports save the same record without changing the current book, route or recents', async () => {
  const publish = jest.fn(),
    refresh = jest.fn(),
    push = jest.fn(),
    book = ({
      key: 'vault-book',
      name: 'Synthetic',
      format: 'EPUB'
    } as any);
  (BookUtil.addBook as any).mockResolvedValue(undefined);
  (DatabaseService.saveRecord as any).mockResolvedValue(undefined);
  const controller = new ImportLocal(({
    handleReadingBook: publish,
    handleFetchBooks: refresh,
    history: {
      push
    }
  } as any));
  await controller.handleAddBook(book, new ArrayBuffer(1), true);
  expect(DatabaseService.saveRecord).toHaveBeenLastCalledWith(book, 'books');
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(publish).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
  expect(ConfigService.setListConfig).not.toHaveBeenCalled();
});
