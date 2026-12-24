import {excludeVaultBook,allowVaultBook,readVaultExcludedHashes,VAULT_EXCLUDED_HASHES_KEY} from './vaultBookExclusions';
import {planVaultImports,reconcileVaultInventory} from './vaultInventory';
import {it,expect} from '@jest/globals';
it('retains deletion across config reloads and repeated scans, but permits explicit reimport',()=>{
 const data=new Map<string,string>(),config={getItem:(key:string)=>data.get(key)||null,setItem:(key:string,value:string)=>data.set(key,value)},hash='a'.repeat(32),entries=[{path:'Reader Center/book/book.epub',name:'book.epub',size:3,md5:hash}];
 excludeVaultBook(config,hash);excludeVaultBook(config,hash);
 const reloaded={...config};expect(readVaultExcludedHashes(reloaded)).toEqual([hash]);
 expect(planVaultImports([],entries,readVaultExcludedHashes(reloaded))).toEqual([]);
 expect(reconcileVaultInventory([],entries,readVaultExcludedHashes(reloaded))).toEqual([]);
 allowVaultBook(config,hash);expect(planVaultImports([],entries,readVaultExcludedHashes(config))).toEqual([hash]);
 data.set(VAULT_EXCLUDED_HASHES_KEY,'broken');expect(()=>readVaultExcludedHashes(config)).toThrow('暂停自动导入');
});
