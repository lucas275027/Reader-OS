import {validCategoryFields} from '../../models/bookCategories';
import type {PrimaryCategory} from '../../models/bookCategories';
import {validBookTags} from '../../reader-ui/adapters/bookTags';
export interface MetadataFields {
    name: string;
    author: string;
    publisher: string;
    description: string;
    cover: string;
    tags?: string[];
    primaryCategory?:PrimaryCategory;
    categorySource?:"manual"|"ai";
}
export interface MetadataRevision {
    schema: 1;
    md5: string;
    revision: string;
    parents: string[];
    updatedAt: number;
    fields: MetadataFields;
}
export interface MetadataSnapshot {
    md5: string;
    heads: MetadataRevision[];
    revisions?: string[];
}
export const validMetadataMd5 = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
export function metadataFields(book: any): MetadataFields { return { name: book.name || '', author: book.author || '', publisher: book.publisher || '', description: book.description || '', cover: book.cover || '', ...(Array.isArray(book.tags)?{tags:[...book.tags]}:{}),...(book.primaryCategory!==undefined?{primaryCategory:book.primaryCategory}:{}),...(book.categorySource!==undefined?{categorySource:book.categorySource}:{}) }; }
export function validMetadataRecord(r: any): r is MetadataRevision {
    const f = r?.fields;
    return r?.schema === 1 && validMetadataMd5(r.md5) && /^[a-f0-9]{64}$/.test(r.revision) && Array.isArray(r.parents) && r.parents.length <= 100 && r.parents.every((p: string) => /^[a-f0-9]{64}$/.test(p)) && Number.isSafeInteger(r.updatedAt) && r.updatedAt >= 0 && f && typeof f.name === 'string' && !!f.name.trim() && f.name.length <= 1000 && typeof f.author === 'string' && f.author.length <= 2000 && typeof f.publisher === 'string' && f.publisher.length <= 2000 && typeof f.description === 'string' && f.description.length <= 100000 && typeof f.cover === 'string' && f.cover.length <= 5800000 && (f.tags===undefined||validBookTags(f.tags)) && validCategoryFields(f) && (f.cover === '' || /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(f.cover));
}
export function stampMetadata<T>(book: T, record: MetadataRevision): T & {
    readerMetadataHeads: string[];
    readerMetadataConflicts: MetadataRevision[];
} { return { ...book, readerMetadataHeads: [record.revision], readerMetadataConflicts: [] }; }
export function applyMetadataSnapshot<T extends {
    md5?: string;
}>(books: T[], snapshot: MetadataSnapshot): any[] {
    if (!snapshot || !validMetadataMd5(snapshot.md5) || !Array.isArray(snapshot.heads) || snapshot.heads.length > 100 || !snapshot.heads.every(r => validMetadataRecord(r) && r.md5 === snapshot.md5))
        throw Error('同步资料无效，已保留本机资料');
    if (!snapshot.heads.length)
        return books;
    const heads = snapshot.heads.map(r => r.revision).sort();
    return books.map((book: any) => {
        if (book.md5 !== snapshot.md5)
            return book;
        const known = snapshot.revisions || snapshot.heads.flatMap(r => [r.revision, ...r.parents]);
        if ((book.readerMetadataHeads || []).some((h: string) => !known.includes(h)))
            throw Error('资料版本尚未同步完整，已保留本机较新资料，请稍后刷新');
        if (snapshot.heads.length > 1)
            return { ...book, readerMetadataHeads: heads, readerMetadataConflicts: snapshot.heads };
        if (JSON.stringify(book.readerMetadataHeads) === JSON.stringify(heads) && !book.readerMetadataConflicts?.length)
            return book;
        return { ...stampMetadata(book, snapshot.heads[0]), ...snapshot.heads[0].fields, readerMetadataBackup: book.readerMetadataBackup || metadataFields(book) };
    });
}

let metadataQueue:Promise<unknown>=Promise.resolve();
export function withMetadataLock<T>(operation:()=>Promise<T>):Promise<T>{
 const result=metadataQueue.then(operation);metadataQueue=result.catch(()=>undefined);return result;
}
