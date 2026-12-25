import { DEFAULT_READER_DATA_FOLDER, readerDataPaths, folderAncestors } from '../storage/ReaderDataPaths';
import {renderBookTagIndex} from './BookTagIndex';
import { createHash } from 'node:crypto';
export const METADATA_FOLDER = 'Reader Center/Book Metadata';
export const MAX_METADATA_SIZE = 6000000;
export interface BookMetadataFields {
    name: string;
    author: string;
    publisher: string;
    description: string;
    cover: string;
    tags?: string[];
    primaryCategory?:"思维与战略"|"政治与制度"|"经济与商业"|"未分类";
    categorySource?:"manual"|"ai";
}
export interface BookMetadataRevision {
    schema: 1;
    md5: string;
    revision: string;
    parents: string[];
    updatedAt: number;
    fields: BookMetadataFields;
}
export interface BookMetadataSnapshot {
    md5: string;
    heads: BookMetadataRevision[];
    revisions?: string[];
}
export interface BookMetadataSave {
    md5: string;
    expectedHeads: string[];
    fields: BookMetadataFields;
}
interface MetadataVault {
    getAbstractFileByPath(path: string): unknown;
    getFiles(): Array<{
        path: string;
        stat: {
            size: number;
        };
    }>;
    createFolder(path: string): Promise<unknown>;
    read(file: {
        path: string;
    }): Promise<string>;
    create(path: string, text: string): Promise<unknown>;
    modify?(file: {path:string}, text:string): Promise<unknown>;
}
const hashPattern = /^[a-f0-9]{64}$/;
export const validMd5 = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{32}$/.test(v);
export const validHeads = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 100 && new Set(v).size === v.length && v.every(h => typeof h === 'string' && hashPattern.test(h));
export const validBookTags=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=30&&v.every(t=>typeof t==='string'&&t.length<=100&&/^[\p{L}\p{M}\p{N}_-]+(?:\/[\p{L}\p{M}\p{N}_-]+)*$/u.test(t)&&!/^\p{N}+$/u.test(t))&&new Set(v.map(t=>t.toLowerCase())).size===v.length;
export function validMetadataFields(value: unknown): value is BookMetadataFields {
    if (!value || typeof value !== 'object')
        return false;
    const f = value as BookMetadataFields;
    return typeof f.name === 'string' && !!f.name.trim() && f.name.length <= 1000 &&
        typeof f.author === 'string' && f.author.length <= 2000 && typeof f.publisher === 'string' && f.publisher.length <= 2000 &&
        typeof f.description === 'string' && f.description.length <= 100000 && typeof f.cover === 'string' && f.cover.length <= 5800000 &&
        (f.tags === undefined || validBookTags(f.tags)) && (f.primaryCategory===undefined||["思维与战略","政治与制度","经济与商业","未分类"].includes(f.primaryCategory)) && (f.categorySource===undefined||(f.primaryCategory!==undefined&&["manual","ai"].includes(f.categorySource))) &&
        (f.cover === '' || /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(f.cover));
}
export function parseMetadataSave(v: unknown): BookMetadataSave | null {
    const r = v as BookMetadataSave;
    return r && validMd5(r.md5) && validHeads(r.expectedHeads) && validMetadataFields(r.fields) ? { md5: r.md5, expectedHeads: [...r.expectedHeads], fields: cleanFields(r.fields) } : null;
}
function cleanFields(f: BookMetadataFields): BookMetadataFields { return { name: f.name, author: f.author, publisher: f.publisher, description: f.description, cover: f.cover, ...(f.tags!==undefined?{tags:[...f.tags]}:{}),...(f.primaryCategory!==undefined?{primaryCategory:f.primaryCategory}:{}),...(f.categorySource!==undefined?{categorySource:f.categorySource}:{}) }; }
function body(r: Omit<BookMetadataRevision, 'revision'>) { return { schema: 1, md5: r.md5, parents: [...r.parents].sort(), updatedAt: r.updatedAt, fields: cleanFields(r.fields) }; }
function digest(r: Omit<BookMetadataRevision, 'revision'>) { return createHash('sha256').update(JSON.stringify(body(r))).digest('hex'); }
/** Immutable revisions keep offline edits from replacing another device's files. */
export class VaultBookMetadataStore {
    private writesPaused = false;
    pauseWrites(): void { this.writesPaused = true; }
    private queue: Promise<unknown> = Promise.resolve();
    private readonly folder: string;
    constructor(private vault: MetadataVault, root = DEFAULT_READER_DATA_FOLDER) { this.folder = readerDataPaths(root).metadata; }
    async settled(): Promise<void> { await this.queue; }
    async read(md5: string): Promise<BookMetadataSnapshot> {
        if (!validMd5(md5))
            throw Error('无效的图书身份');
        const prefix = `${this.folder}/${md5}/`, records = new Map<string, BookMetadataRevision>();
        const files = this.vault.getFiles().filter(f => f.path.startsWith(prefix) && f.path.endsWith('.json'));
        if (files.length > 1000)
            throw Error('图书资料版本过多，请检查同步文件夹');
        for (const file of files) {
            if (file.stat.size > MAX_METADATA_SIZE)
                throw Error('图书资料过大，封面请使用较小图片');
            const text = await this.vault.read(file);
            if (text.length > MAX_METADATA_SIZE)
                throw Error('图书资料过大');
            let r: BookMetadataRevision;
            try {
                r = JSON.parse(text);
            }
            catch {
                throw Error('图书资料 JSON 损坏，请等待网盘同步完成后刷新');
            }
            if (!r || r.schema !== 1 || r.md5 !== md5 || !validHeads(r.parents) || !validMetadataFields(r.fields) || !Number.isSafeInteger(r.updatedAt) || r.updatedAt < 0 || !hashPattern.test(r.revision) || file.path !== `${prefix}${r.revision}.json` || digest(r) !== r.revision)
                throw Error('图书资料校验失败，请检查网盘同步文件');
            records.set(r.revision, { ...body(r), schema: 1, revision: r.revision });
        }
        const parents = new Set<string>();
        for (const r of records.values())
            for (const p of r.parents) {
                if (!records.has(p))
                    throw Error('图书资料尚未同步完整，请稍后刷新');
                parents.add(p);
            }
        return { md5, revisions: [...records.keys()], heads: [...records.values()].filter(r => !parents.has(r.revision)).sort((a, b) => a.revision.localeCompare(b.revision)) };
    }
    syncTagIndex(snapshot:BookMetadataSnapshot):Promise<void> {
        if (this.writesPaused) return Promise.reject(new Error('阅读数据正在移动，请稍后重试'));
        const result = this.queue.then(() => this.syncTagIndexNow(snapshot));
        this.queue = result.catch(() => undefined);
        return result;
    }
    private async syncTagIndexNow(snapshot:BookMetadataSnapshot):Promise<void> {
        if(!this.vault.modify||snapshot.heads.length!==1)return;
        const record=snapshot.heads[0];if(record.fields.tags===undefined&&record.fields.primaryCategory===undefined)return;
        if(!validMd5(snapshot.md5)||record.md5!==snapshot.md5||!validMetadataFields(record.fields))throw Error('图书分类资料无效');
        const suffix=`--${snapshot.md5}.md`,indexes=this.vault.getFiles().filter(f=>f.path.startsWith(`${this.folder}/`)&&f.path.endsWith(suffix));
        if(indexes.length>1)throw Error('图书标签索引重复，请检查网盘同步文件');
        const title=record.fields.name.replace(/[\\/:*?"<>|\r\n]/g,'-').replace(/^[ .-]+|[ .-]+$/g,'').slice(0,40)||'图书资料';
        const path=indexes[0]?.path||`${this.folder}/${title}${suffix}`,file=this.vault.getAbstractFileByPath(path);
        const previous=file?await this.vault.read({path}):'';
        if(!file&&!record.fields.tags?.length&&record.fields.primaryCategory===undefined)return;
        const text=renderBookTagIndex(record,previous);if(text===previous)return;
        for(const part of folderAncestors(this.folder))if(!this.vault.getAbstractFileByPath(part))await this.vault.createFolder(part);
        if(file)await this.vault.modify({path},text);else await this.vault.create(path,text);
    }
    save(input: BookMetadataSave): Promise<BookMetadataRevision> {
      if (this.writesPaused) return Promise.reject(new Error('阅读数据正在移动，请稍后重试'));
        const result = this.queue.then(() => this.saveNow(input));
        this.queue = result.catch(() => undefined);
        return result;
    }
    private async saveNow(input: BookMetadataSave): Promise<BookMetadataRevision> {
        const request = parseMetadataSave(input);
        if (!request)
            throw Error('图书资料无效或封面过大，请选择 PNG/JPEG/WebP/GIF 图片');
        const current = await this.read(request.md5), heads = current.heads.map(r => r.revision).sort();
        if (JSON.stringify(heads) !== JSON.stringify([...request.expectedHeads].sort()))
            throw Error('另一个设备已更新资料，请刷新书架并重新打开编辑窗口');
        const b = { schema: 1 as const, md5: request.md5, parents: heads, updatedAt: Date.now(), fields: request.fields };
        const record = { ...b, revision: digest(b) }, text = JSON.stringify(record, null, 2);
        if (Buffer.byteLength(text, 'utf8') > MAX_METADATA_SIZE)
            throw Error('资料超过 6 MB，请缩小封面图片');
        for (const folder of folderAncestors(`${this.folder}/${request.md5}`))
            if (!this.vault.getAbstractFileByPath(folder))
                await this.vault.createFolder(folder);
        await this.vault.create(`${this.folder}/${request.md5}/${record.revision}.json`, text);
        return record;
    }
}
