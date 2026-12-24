import {it,expect,beforeEach} from '@jest/globals';
jest.mock('../../utils/file/bookUtil',()=>({__esModule:true,default:{deleteBook:jest.fn(async()=>{})}}));
jest.mock('../../utils/file/coverUtil',()=>({__esModule:true,default:{deleteCover:jest.fn(async()=>{})}}));
jest.mock('../../utils/storage/databaseService',()=>({__esModule:true,default:{getRecord:jest.fn(async()=>({key:'book',format:'EPUB',md5:'a'.repeat(32)})),deleteRecord:jest.fn(async()=>{}),deleteRecordsByBookKey:jest.fn(async()=>{})}}));
jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{getItem:jest.fn(),setItem:jest.fn(),getReaderConfig:()=>'',deleteListConfig:jest.fn(),deleteFromAllMapConfig:jest.fn(),deleteObjectConfig:jest.fn()}}));
jest.mock('react-device-detect',()=>({isElectron:false}));
import {bookRemovalServices} from './bookRemovalServices';
import DatabaseService from '../../utils/storage/databaseService';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
import {VAULT_EXCLUDED_HASHES_KEY} from '../../utils/reader/vaultBookExclusions';
beforeEach(()=>{jest.clearAllMocks();(DatabaseService.getRecord as any).mockResolvedValue({key:'book',format:'EPUB',md5:'a'.repeat(32)});});
it('persists the hash exclusion before permanently removing the book record',async()=>{
 await bookRemovalServices.purge('book');
 expect(ConfigService.setItem).toHaveBeenCalledWith(VAULT_EXCLUDED_HASHES_KEY,JSON.stringify(['a'.repeat(32)]));
 expect((ConfigService.setItem as any).mock.invocationCallOrder[0]).toBeLessThan((DatabaseService.deleteRecord as any).mock.invocationCallOrder[0]);
});
it('does not delete anything when retaining the deletion identity fails',async()=>{
 (ConfigService.setItem as any).mockImplementationOnce(()=>{throw Error('storage full');});
 await expect(bookRemovalServices.purge('book')).rejects.toThrow('storage full');
 expect(DatabaseService.deleteRecord).not.toHaveBeenCalled();
});
