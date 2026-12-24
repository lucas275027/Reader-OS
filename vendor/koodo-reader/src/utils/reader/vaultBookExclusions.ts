export const VAULT_EXCLUDED_HASHES_KEY='readerCenterExcludedBookHashes';
interface Config {getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>unknown;}
const valid=(hash:string)=>/^[a-f0-9]{32}$/.test(hash);
/** A retained Vault original is not permission to undo an explicit local deletion. */
export function readVaultExcludedHashes(config:Pick<Config,'getItem'>):string[] {
 const raw=config.getItem(VAULT_EXCLUDED_HASHES_KEY);if(!raw)return [];
 try{const values=JSON.parse(raw);if(Array.isArray(values)&&values.every(v=>typeof v==='string'&&valid(v)))return [...new Set<string>(values)];}catch{}
 throw Error('图书删除记录读取失败，已暂停自动导入');
}
export function excludeVaultBook(config:Config,hash:string|undefined):void {
 if(hash&&valid(hash))config.setItem(VAULT_EXCLUDED_HASHES_KEY,JSON.stringify([...new Set([...readVaultExcludedHashes(config),hash])]));
}
export function allowVaultBook(config:Config,hash:string):void {
 const hashes=readVaultExcludedHashes(config);if(hashes.includes(hash))config.setItem(VAULT_EXCLUDED_HASHES_KEY,JSON.stringify(hashes.filter(value=>value!==hash)));
}

export const SYNCED_PURGED_KEYS='readerCenterSyncedPurgedBooks';
export function readSyncedPurgedKeys(config:Pick<Config,'getItem'>):string[]{const raw=config.getItem(SYNCED_PURGED_KEYS);if(!raw)return [];const keys=JSON.parse(raw);if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string'))throw Error('同步删除状态读取失败');return keys;}
