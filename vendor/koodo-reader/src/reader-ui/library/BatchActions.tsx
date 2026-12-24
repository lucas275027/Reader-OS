import React from 'react';
import type Book from '../../models/Book';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import DatabaseService from '../../utils/storage/databaseService';
import BookUtil from '../../utils/file/bookUtil';
import { preCacheAllBooks } from '../../utils/common';
import { exportBooks, exportNotes, exportHighlights, exportDictionaryHistory } from '../../utils/file/export';
import { executeBatchExport } from '../adapters/batchCommands';
import {addBatchBookTags,BatchTagResult} from '../adapters/batchBookTags';
import {bookTagSuggestions,parseBookTags} from '../adapters/bookTags';
import {publishBookMetadata} from '../../utils/reader/bookMetadataVaultBridge';
import {withMetadataLock} from '../../utils/reader/bookMetadataSync';
import {BookTagPicker} from './BookTagPicker';
import { BookExportPanel } from './BookExportPanel';
import { Menu } from '../overlays/Menu';
import { Dialog } from '../overlays/Dialog';
import { Button, Message } from '../primitives/Controls';
import css from './LibraryTasks.module.css';
export interface BatchActionsProps {
  books: Book[];
  visibleBooks: Book[];
  selectedBooks: string[];
  searchResults: Book[];
  isSearch: boolean;
  handleSelectBook: (value: boolean) => void;
  handleSelectedBooks: (keys: string[]) => void;
  handleAddDialog: (value: boolean) => void;
  handleDeleteDialog: (value: boolean) => void;
  t: (text: string) => string;
}
export function BatchActions(p: BatchActionsProps) {
  const [panel, setPanel] = React.useState<'export' | 'tools' | 'tags' | null>(null),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState(''),
    [status, setStatus] = React.useState('');
  const [tagText,setTagText]=React.useState(''),[tagResult,setTagResult]=React.useState<BatchTagResult|null>(null),[progress,setProgress]=React.useState({done:0,total:0});
  const tagTrigger=React.useRef<HTMLElement>(null),tagInput=React.useRef<HTMLInputElement>(null),tagAbort=React.useRef<AbortController|null>(null);
  const tagRecoveries=React.useRef<BatchTagResult['failed']>([]);
  const suggestions=React.useMemo(()=>bookTagSuggestions(p.books),[p.books]);
  const trigger = React.useRef<HTMLElement>(null),
    epoch = React.useRef(0),
    running = React.useRef(false);
  const selection = p.selectedBooks.join('\n');
  React.useEffect(() => {
    epoch.current++;
    running.current = false;
    setBusy(false);
    setError('');
    setStatus('');
    setPanel(null);
    setTagText('');setTagResult(null);tagRecoveries.current=[];
    return () => {
      epoch.current++;
      tagAbort.current?.abort();
    };
  }, [selection]);
  const keys = Array.from(new Set((p.isSearch ? p.searchResults : p.visibleBooks).map(book => book.key))),
    all = keys.length > 0 && keys.every(key => p.selectedBooks.includes(key));
  const closeSelection = () => {
    p.handleSelectedBooks([]);
    p.handleSelectBook(false);
  };
  const run = async (job: () => Promise<void|string>) => {
    if (running.current) return;
    const token = epoch.current;
    running.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const message=await job();
      if (token === epoch.current) setStatus(typeof message==='string'?message:'操作已完成');
    } catch (reason) {
      if (token === epoch.current) setError(reason instanceof Error ? reason.message : '操作失败，请重试');
    } finally {
      if (token === epoch.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };
  const records = () => DatabaseService.getRecordsByKeys(p.selectedBooks, 'books');
  const retryKeys=tagResult?[...tagResult.failed.map(f=>f.key),...tagResult.pending]:p.selectedBooks;
  const addTags=()=>run(async()=>{
    const tags=parseBookTags(tagText),token=epoch.current,controller=new AbortController();tagAbort.current=controller;
    setProgress({done:0,total:retryKeys.length});
    try{
      const result=await addBatchBookTags([...retryKeys],tags,{get:key=>DatabaseService.getRecord(key,'books'),publish:publishBookMetadata,save:book=>DatabaseService.updateRecord(book,'books'),exclusive:withMetadataLock},{signal:controller.signal,recoveries:tagRecoveries.current,onProgress:(done,total)=>{if(token===epoch.current)setProgress({done,total});}});
      window.dispatchEvent(new Event('reader-center:inventory-updated'));
      if(token===epoch.current){setTagResult(result);tagRecoveries.current=[...tagRecoveries.current.filter(f=>result.pending.includes(f.key)),...result.failed.filter(f=>f.accepted)];}
      return `本次已添加 ${result.saved} 本，原已包含 ${result.skipped} 本，失败 ${result.failed.length} 本${result.remaining?`，尚未处理 ${result.remaining} 本`:''}。`;
    }finally{if(tagAbort.current===controller)tagAbort.current=null;}
  });
  return <><div className={css.row} role="toolbar" aria-label="批量图书操作"><strong>已选 {p.selectedBooks.length} 本</strong><Button disabled={busy} onClick={() => p.handleSelectedBooks(all ? [] : keys)}>{all ? '取消全选' : '选择当前全部'}</Button><Button disabled={busy || !p.selectedBooks.length} onClick={() => p.handleAddDialog(true)}>加入书架</Button><Button variant="solid" tone="accent" ref={tagTrigger} disabled={busy||!p.selectedBooks.length} onClick={()=>{setTagText('');setTagResult(null);setError('');setStatus('');setPanel('tags');}}>添加标签</Button><Menu triggerRef={trigger} trigger={<Button aria-label="更多批量操作" disabled={busy || !p.selectedBooks.length}>更多</Button>} actions={[{
        id: 'favorite',label:'加入收藏',group:'organize',onSelect:()=>{void run(async()=>{for(const key of p.selectedBooks)ConfigService.setListConfig(key,'favoriteBooks');closeSelection();});}
      },{
        id: 'export',
        label: '导出所选图书内容…',
        onSelect: () => setPanel('export')
      }, {
        id: 'tools',
        label: '离线与缓存工具…',
        onSelect: () => setPanel('tools')
      }, {
        id: 'delete',
        label: '移入回收站…',
        group: 'danger',
        danger: true,
        onSelect: () => p.handleDeleteDialog(true)
      }]} /><Button disabled={busy} onClick={closeSelection}>结束多选</Button></div>{error && !panel && <Message error>{error}</Message>}{status&&!panel&&<Message>{status}</Message>}<Dialog open={!!panel} label={panel==='tags'?'批量添加标签':panel === 'export' ? '批量导出图书内容' : '批量离线工具'} description={`已选择 ${p.selectedBooks.length} 本图书`} triggerRef={panel==='tags'?tagTrigger:trigger} initialFocus={panel==='tags'?tagInput:undefined} footer={panel==='tags'?<><Button disabled={busy} onClick={()=>setPanel(null)}>{tagResult?'关闭':'取消'}</Button>{busy?<Button onClick={()=>{tagAbort.current?.abort();setStatus('正在停止，当前图书保存后不再处理后续图书。');}}>停止后续处理</Button>:<Button variant="solid" tone="accent" disabled={!tagText.trim()} onClick={()=>{if(tagResult&&!retryKeys.length)setPanel(null);else void addTags();}}>{tagResult?retryKeys.length?`重试未完成 · ${retryKeys.length}`:'完成':`添加到所选 ${p.selectedBooks.length} 本`}</Button>}</>:undefined} onClose={() => {
      if (busy&&panel==='tags'){tagAbort.current?.abort();setStatus('正在停止，当前图书保存后不再处理后续图书。');}else if (!busy) setPanel(null);
    }}>{panel==='tags'?<div className={css.form}><p>为所选图书新增跨领域标签，保留每本书原有的标签，重复标签会自动跳过。</p><BookTagPicker value={tagText} onChange={value=>{setTagText(value);setTagResult(null);setStatus('');setError('');}} suggestions={suggestions} disabled={busy} inputRef={tagInput}/>{busy&&<Message>已处理 {progress.done} / {progress.total} 本图书…</Message>}{!!tagResult?.failed.length&&<ul className={css.failures} aria-label="未完成的图书">{tagResult.failed.map(f=><li key={f.key}><strong>{f.name}</strong><span>{f.error}</span></li>)}</ul>}</div>:panel === 'export' ? <BookExportPanel busy={busy} kinds={['original', 'notes', 'highlights', 'dictionary']} onExport={payload => run(() => executeBatchExport(p.selectedBooks, payload, {
        books: keys => DatabaseService.getRecordsByKeys(keys, 'books'),
        notes: keys => DatabaseService.getRecordsByBookKeys(keys, 'notes'),
        words: keys => DatabaseService.getRecordsByBookKeys(keys, 'words'),
        exportBooks,
        exportNotes,
        exportHighlights,
        exportDictionary: exportDictionaryHistory
      }))} /> : <div className={css.form}><Message>PDF 不生成预缓存。原始文件和阅读记录会保留。</Message><Button disabled={busy} onClick={() => run(async () => {
          const books = (await records()).filter(book => book.format !== 'PDF');
          if (!books.length) throw new Error('所选图书没有可生成的预缓存');
          await preCacheAllBooks(books);
        })}>生成预缓存</Button><Button disabled={busy} onClick={() => run(async () => {
          for (const book of await records()) await BookUtil.deleteBook('cache-' + book.key, 'zip');
        })}>删除预缓存</Button></div>}{error && <Message error>{error}</Message>}{status && <Message>{status}</Message>}</Dialog></>;
}
