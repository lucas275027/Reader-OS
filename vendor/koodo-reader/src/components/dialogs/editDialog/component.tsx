import {bookTagSuggestions} from '../../../reader-ui/adapters/bookTags';
import type {BookTagSuggestion} from '../../../reader-ui/library/BookTagPicker';
import React from 'react';
import {withMetadataLock} from '../../../utils/reader/bookMetadataSync';
import {publishBookMetadata} from '../../../utils/reader/bookMetadataVaultBridge';
import type { EditDialogProps } from './interface';
import { BookMetadataPanel } from '../../../reader-ui/library/BookMetadataPanel';
import { saveBookMetadata } from '../../../reader-ui/adapters/bookMetadata';
import { Dialog } from '../../../reader-ui/overlays/Dialog';
import { Message } from '../../../reader-ui/primitives/Controls';
import DatabaseService from '../../../utils/storage/databaseService';
import CoverUtil from '../../../utils/file/coverUtil';
import { getBookMetadata } from '../../../utils/request/reader';
import {requestReaderCenterAi,requestReaderCenterAiStatus} from '../../../utils/reader/readerCenterHostBridge';
import {parseAiBookMetadata} from '../../../reader-ui/adapters/aiBookMetadata';
import { isElectron } from 'react-device-detect';
export default function EditDialog(p: EditDialogProps) {
  const [loaded, setLoaded] = React.useState<{
      book: any;
      cover: string;
      suggestions:BookTagSuggestion[];
    } | null>(null),
    [error, setError] = React.useState('');
  React.useEffect(() => {
    let active = true;
    let owned = '';
    setLoaded(null);
    setError('');
    (async () => {
      const book = await DatabaseService.getRecord(p.currentBook.key, 'books');
      if (!book) throw new Error('图书已不存在');
      const [cover,allBooks]=await Promise.all([CoverUtil.getCover(book),DatabaseService.getAllRecords('books').catch(()=>[book])]);
      if (cover?.startsWith('blob:') && cover !== book.cover) owned = cover;
      if (active) setLoaded({
        book,
        cover: cover || '',suggestions:bookTagSuggestions(allBooks)
      });else if (owned) URL.revokeObjectURL(owned);
    })().catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : '图书信息读取失败');
    });
    return () => {
      active = false;
      if (owned) URL.revokeObjectURL(owned);
    };
  }, [p.currentBook.key]);
  const close = () => p.handleEditDialog(false);
  if (!loaded) return <Dialog open label="编辑图书信息" onClose={close}><Message error={!!error}>{error || '正在读取图书信息…'}</Message></Dialog>;
  return <BookMetadataPanel tagSuggestions={loaded.suggestions} book={loaded.book} initialCover={loaded.cover} onClose={close} onSave={async draft => {
    await withMetadataLock(()=>saveBookMetadata(loaded.book, draft, {
      publish: publishBookMetadata,
      save: async book => {
        await DatabaseService.updateRecord(book, 'books');
      },
      saveCover: book => CoverUtil.addCover(book),
      downloadCover: async url => {
        const response = await fetch(url);
        if (!response.ok) throw new Error('封面下载失败');
        return CoverUtil.blobToBase64(await response.blob());
      }
    }));
    p.handleRefreshBookCover(loaded.book.key);
    p.handleFetchBooks();
    p.handleActionDialog(false);
  }} onAiFill={async (draft,signal,options)=>{if(window.parent===window)throw new Error("请在 Obsidian Reader OS 中配置 AI 后使用补齐功能。");const status=await requestReaderCenterAiStatus({signal});if(!status.configured)throw new Error("请先在 Reader OS 设置中配置 AI 服务。");return parseAiBookMetadata(await requestReaderCenterAi({purpose:"book-metadata",bookKey:loaded.book.key,bookTitle:draft.name.slice(0,300),chapter:"图书信息补齐",selectedText:"",history:[],context:JSON.stringify({name:draft.name,author:draft.author,publisher:draft.publisher,description:draft.description,...options}).slice(0,10000),question:'请优先检索所选书目来源，再按四个维度整理300—500字简介。只返回图书信息JSON，遵循rewriteDescription选项，不修改其他已有信息。'},{signal,timeoutMs:90000}));}} onLookup={async (name, author) => {
    if (!p.isAuthed) throw new Error('当前账号无法使用元数据服务，可以手动编辑图书信息。');
    const result = await getBookMetadata(name, author);
    if (result?.code !== 200) throw new Error('元数据查询失败，请重试');
    return Array.isArray(result.data) ? result.data : [];
  }} locate={isElectron ? async () => {
    const fs = window.require('fs');
    if (!loaded.book.path || !fs.existsSync(loaded.book.path)) throw new Error('图书文件不存在');
    await window.require('electron').ipcRenderer.invoke('open-explorer-folder', {
      path: loaded.book.path,
      isFolder: false
    });
  } : undefined} relink={isElectron ? () => window.require('electron').ipcRenderer.invoke('select-file') : undefined} />;
}
