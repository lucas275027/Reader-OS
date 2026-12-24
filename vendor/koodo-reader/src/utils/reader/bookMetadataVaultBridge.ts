import BookUtil from '../file/bookUtil';
import {persistVaultOriginal} from './vaultOriginalBridge';
import DatabaseService from '../storage/databaseService';
import CoverUtil from '../file/coverUtil';
import { MetadataRevision, metadataFields, stampMetadata, withMetadataLock, validMetadataMd5, validMetadataRecord } from './bookMetadataSync';
let sequence = 0;
export async function portableMetadataFields(book: any) {
    const fields = metadataFields(book);
    let url = fields.cover.startsWith('data:image/') ? fields.cover : await CoverUtil.getCover(book);
    const originalUrl = url;
    try {
        if (url && !url.startsWith('data:image/')) {
            if (!/^(blob:|https?:)/.test(url))
                throw Error('封面是本机文件路径，请重新选择封面后保存');
            const response = await fetch(url);
            if (!response.ok)
                throw Error('封面读取失败');
            const blob = await response.blob();
            if (blob.size > 4300000)
                throw Error('封面过大，请缩小到 4 MB 以内');
            url = await CoverUtil.blobToBase64(blob);
        }
        fields.cover = url || '';
        return fields;
    }
    finally {
        if (originalUrl?.startsWith('blob:') && originalUrl !== book.cover)
            URL.revokeObjectURL(originalUrl);
    }
}
export async function publishBookMetadata(book: any): Promise<any> {
    if (window.parent === window)
        return book;
    if (!validMetadataMd5(book.md5))
        throw Error('这本书缺少文件指纹，请从 Vault Books 重新导入后同步资料');
    const fields = await portableMetadataFields(book);
    const save=()=>{const requestId=`metadata-${Date.now()}-${++sequence}`;return new Promise<MetadataRevision>((resolve, reject) => {
        const parent = window.parent;
        const cleanup = () => { clearTimeout(timer); window.removeEventListener('message', listener); };
        const listener = (e: MessageEvent) => {
            if (e.source !== parent || e.data?.type !== 'reader-center:book-metadata-result' || e.data.requestId !== requestId)
                return;
            cleanup();
            if (e.data.error)
                reject(Error(String(e.data.error)));
            else if (validMetadataRecord(e.data.record) && e.data.record.md5 === book.md5)
                resolve(e.data.record);
            else
                reject(Error('同步确认无效，资料未保存'));
        };
        const timer = setTimeout(() => { cleanup(); reject(Error('资料保存超时，请检查网盘或磁盘状态后重试')); }, 30000);
        window.addEventListener('message', listener);
        try {
            parent.postMessage({ type: 'reader-center:book-metadata-save', requestId, md5: book.md5, expectedHeads: book.readerMetadataHeads || [], fields }, '*');
        }
        catch (e) {
            cleanup();
            reject(e);
        }
    });
    };
    let record:MetadataRevision;
    try{record=await save();}catch(reason){
        if(!(reason instanceof Error)||reason.message!=='原书尚未保存到图书文件夹')throw reason;
        const original=await BookUtil.fetchBook(book.key,book.format,true,book.path||'');
        if(!(original instanceof ArrayBuffer))throw Error('找不到本机原书，请重新选择该图书文件导入；现有笔记已保留');
        await persistVaultOriginal(new File([original],`${String(book.name).slice(0,160)}.${String(book.format).toLowerCase()}`));
        record=await save();
    }
    return { ...stampMetadata(book, record), ...fields };
}
export async function publishLocalBookMetadata(onProgress: (text: string) => void) {
    const books = await DatabaseService.getAllRecords('books');
    let saved = 0, skipped = 0;
    const failed: string[] = [];
    for (const book of books) {
        if (!validMetadataMd5(book.md5) || book.readerMetadataHeads?.length) {
            skipped++;
            continue;
        }
        try {
            onProgress(`正在发布 ${saved + failed.length + 1} / ${books.length}：${book.name}`);
            await withMetadataLock(async()=>{const current=await DatabaseService.getRecord(book.key,'books');if(!current||current.readerMetadataHeads?.length)throw Error('资料已发生变化，请刷新后重试');const next=await publishBookMetadata(current);await DatabaseService.updateRecord(next,'books');});
            saved++;
        }
        catch (e) {
            failed.push(`${book.name}：${e instanceof Error ? e.message : '写入失败'}`);
        }
    }
    return `已发布 ${saved} 本，跳过 ${skipped} 本（已同步或缺少文件指纹）` + (failed.length ? `；${failed.length} 本失败：${failed.join('；')}` : '。等待网盘同步完成后，在 Windows 刷新书架。');
}
