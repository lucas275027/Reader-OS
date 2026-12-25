import { describe, it, expect } from 'vitest';
import { VaultBookMetadataStore, METADATA_FOLDER } from '../src/import/VaultBookMetadataStore';
function vault() { const files = new Map<string, string>(); const folders = new Set<string>(); return { files, getFiles: () => [...files].map(([path, text]) => ({ path, stat: { size: text.length } })), getAbstractFileByPath: (p: string) => files.has(p) || folders.has(p) ? { path: p } : null, createFolder: async (p: string) => { folders.add(p); }, read: async (f: {
        path: string;
    }) => files.get(f.path)!, create: async (p: string, t: string) => { if (files.has(p))
        throw Error('exists'); files.set(p, t); } }; }
const md5 = 'a'.repeat(32), fields = { name: '测试图书', author: '作者', publisher: '出版社', description: 'Mac 更新的简介', cover: 'data:image/png;base64,YQ==' };
describe('Vault book metadata across devices', () => {
    it('round trips a portable cover and description through independent stores', async () => { const v = vault(), mac = new VaultBookMetadataStore(v), win = new VaultBookMetadataStore(v); const saved = await mac.save({ md5, expectedHeads: [], fields }); expect((await win.read(md5)).heads).toEqual([saved]); expect([...v.files.keys()][0]).toBe(`${METADATA_FOLDER}/${md5}/${saved.revision}.json`); });
    it('rejects stale editors and retains previous revisions', async () => { const v = vault(), s = new VaultBookMetadataStore(v); const a = await s.save({ md5, expectedHeads: [], fields }); await expect(s.save({ md5, expectedHeads: [], fields })).rejects.toThrow('刷新'); const b = await s.save({ md5, expectedHeads: [a.revision], fields: { ...fields, description: '新版' } }); expect(v.files.size).toBe(2); expect((await s.read(md5)).heads).toEqual([b]); });
    it('preserves concurrent branches and allows explicit merge', async () => { const left = vault(), right = vault(), mac = new VaultBookMetadataStore(left), win = new VaultBookMetadataStore(right); const a = await mac.save({ md5, expectedHeads: [], fields }); right.files.set([...left.files.keys()][0], [...left.files.values()][0]); const b = await mac.save({ md5, expectedHeads: [a.revision], fields: { ...fields, description: 'Mac' } }); const c = await win.save({ md5, expectedHeads: [a.revision], fields: { ...fields, description: 'Windows' } }); for (const [p, t] of right.files)
        left.files.set(p, t); expect((await mac.read(md5)).heads.map(h => h.revision).sort()).toEqual([b.revision, c.revision].sort()); await mac.save({ md5, expectedHeads: [b.revision, c.revision], fields }); expect((await mac.read(md5)).heads).toHaveLength(1); });
    it('defers incomplete ancestry and rejects malformed files and nonportable covers', async () => { const v = vault(), s = new VaultBookMetadataStore(v); const a = await s.save({ md5, expectedHeads: [], fields }); await s.save({ md5, expectedHeads: [a.revision], fields }); v.files.delete(`${METADATA_FOLDER}/${md5}/${a.revision}.json`); await expect(s.read(md5)).rejects.toThrow('尚未同步完整'); await expect(s.save({ md5: '../x', expectedHeads: [], fields })).rejects.toThrow(); await expect(s.save({ md5, expectedHeads: [], fields: { ...fields, cover: 'file:///Mac/cover.png' } })).rejects.toThrow(); });
    it('detects changed content under a trusted filename', async () => { const v = vault(), s = new VaultBookMetadataStore(v); await s.save({ md5, expectedHeads: [], fields }); const [p, t] = [...v.files][0]; v.files.set(p, t.replace('Mac 更新的简介', '伪造')); await expect(s.read(md5)).rejects.toThrow('校验'); });
});
import { applyMetadataSnapshot } from '../vendor/koodo-reader/src/utils/reader/bookMetadataSync';
it('updates a separate Windows cache from Mac revisions, preserving unrelated records', async () => {
    const v = vault(), mac = new VaultBookMetadataStore(v), win = new VaultBookMetadataStore(v);
    const saved = await mac.save({ md5, expectedHeads: [], fields });
    let windows: any[] = [{ md5, key: 'windows-id', path: 'C:/books/example.epub', name: '旧简介', percentage: .7 }, { md5: 'c'.repeat(32), key: 'unrelated', name: '其他书' }];
    windows = applyMetadataSnapshot(windows, await win.read(md5));
    expect(windows[0]).toMatchObject({ ...fields, key: 'windows-id', path: 'C:/books/example.epub', percentage: .7 });
    expect(windows[1].name).toBe('其他书');
    const next = await mac.save({ md5, expectedHeads: [saved.revision], fields: { ...fields, description: '再次更新' } });
    windows = applyMetadataSnapshot(windows, await win.read(md5));
    expect(windows[0].description).toBe('再次更新');
    // A delayed filesystem snapshot must never roll back the local accepted head.
    expect(() => applyMetadataSnapshot(windows, { md5, heads: [saved], revisions: [saved.revision] })).toThrow('尚未同步完整');
    expect(windows[0].readerMetadataHeads).toEqual([next.revision]);
});
it('syncs book tags, preserves legacy hashes, and rejects invalid tag payloads', async()=>{
 const v=vault(),s=new VaultBookMetadataStore(v);const legacy=await s.save({md5,expectedHeads:[],fields});
 expect((await s.read(md5)).heads[0]).toEqual(legacy);
 const tagged=await s.save({md5,expectedHeads:[legacy.revision],fields:{...fields,tags:['系统思考','经济/制度']} as any});
 expect((await s.read(md5)).heads[0].fields).toMatchObject({tags:['系统思考','经济/制度']});
 await expect(s.save({md5,expectedHeads:[tagged.revision],fields:{...fields,tags:['bad tag']} as any})).rejects.toThrow();
 const windows=applyMetadataSnapshot([{md5,key:'win'}],await s.read(md5));expect(windows[0].tags).toEqual(['系统思考','经济/制度']);
});
it('projects native tag properties idempotently and preserves text outside its generated block',async()=>{
 const v=vault(),modify=async(f:{path:string},text:string)=>{v.files.set(f.path,text);};const s=new VaultBookMetadataStore({...v,modify});
 const record=await s.save({md5,expectedHeads:[],fields:{...fields,tags:['系统思考']} as any});
 await s.syncTagIndex({md5,heads:[record]});const path=`${METADATA_FOLDER}/测试图书--${md5}.md`;
 expect(v.files.get(path)).toContain('tags: ["系统思考"]');v.files.set(path,v.files.get(path)+'\n手写补充，不要覆盖。\n');
 const second=await s.save({md5,expectedHeads:[record.revision],fields:{...fields,name:'更新后的书名',tags:[]} as any});
 await s.syncTagIndex({md5,heads:[second]});expect(v.files.get(path)?.match(/^---$/gm)).toHaveLength(2);expect(v.files.get(path)).toContain('tags: []');expect(v.files.get(path)).toContain('手写补充，不要覆盖。');expect(v.files.get(path)).toContain('title: "更新后的书名"');expect([...v.files.keys()].filter(p=>p.endsWith('.md'))).toHaveLength(1);
 const text=v.files.get(path);await s.syncTagIndex({md5,heads:[second]});expect(v.files.get(path)).toBe(text);
});
it('round trips a primary category to another device and projects it without requiring tags',async()=>{
 const v=vault(),s=new VaultBookMetadataStore({...v,modify:async(f:{path:string},text:string)=>{v.files.set(f.path,text)}});const old=await s.save({md5,expectedHeads:[],fields});
 const next=await s.save({md5,expectedHeads:[old.revision],fields:{...fields,primaryCategory:'政治与制度',categorySource:'manual'} as any});
 const snapshot=await new VaultBookMetadataStore(v).read(md5);expect(applyMetadataSnapshot([{md5,key:'windows',path:'C:/book.epub'}],snapshot)[0]).toMatchObject({primaryCategory:'政治与制度',categorySource:'manual',path:'C:/book.epub'});await s.syncTagIndex(snapshot);expect([...v.files.values()].find(t=>t.startsWith('---'))).toContain('primary-category: "政治与制度"');
});
