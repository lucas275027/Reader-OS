import {queueBookState} from '../../utils/reader/readerStateSync';
import {excludeVaultBook} from '../../utils/reader/vaultBookExclusions';
import BookUtil from '../../utils/file/bookUtil';
import CoverUtil from '../../utils/file/coverUtil';
import DatabaseService from '../../utils/storage/databaseService';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { isElectron } from 'react-device-detect';
/** Retain the existing stores and file protocol. Keep the book record until file cleanup succeeds, so failures remain visible and retryable. */
export const bookRemovalServices = {
  removeFromShelf: (key: string, shelf: string) => ConfigService.deleteFromMapConfig(shelf, key, 'shelfList'),
  trash: async (key: string) => {
    const book=await DatabaseService.getRecord(key,'books');if(book)await queueBookState(book,'trash');
    ConfigService.setListConfig(key, 'deletedBooks');
    ConfigService.deleteListConfig(key, 'favoriteBooks');
  },
  purge: async (key: string) => {
    const book = await DatabaseService.getRecord(key, 'books');
    if(book)await queueBookState(book,"purged");
    // Persist before deleting the record so an overlapping scan cannot re-add it.
    excludeVaultBook(ConfigService,book?.md5);
    if (ConfigService.getReaderConfig('isDeleteOriginal') === 'yes' && isElectron && book?.path) {
      const fs = window.require('fs');
      if (fs.existsSync(book.path)) fs.unlinkSync(book.path);
    }
    await BookUtil.deleteBook(key, (book?.format || 'epub').toLowerCase());
    await CoverUtil.deleteCover(key);
    await BookUtil.deleteBook('cache-' + key, 'zip');
    await DatabaseService.deleteRecordsByBookKey(key, 'bookmarks');
    await DatabaseService.deleteRecordsByBookKey(key, 'notes');
    await DatabaseService.deleteRecord(key, 'books');
    ConfigService.deleteListConfig(key, 'favoriteBooks');
    ConfigService.deleteFromAllMapConfig(key, 'shelfList');
    ConfigService.deleteListConfig(key, 'recentBooks');
    ConfigService.deleteObjectConfig(key, 'recordLocation');
    ConfigService.deleteObjectConfig(key, 'pdfCrop');
    ConfigService.deleteObjectConfig(key, 'readingTime');
    ConfigService.deleteListConfig(key, 'deletedBooks');
  }
};
