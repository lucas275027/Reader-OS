import {PRIMARY_CATEGORIES,PrimaryCategory} from '../../models/bookCategories';
import {BookTagPicker,BookTagSuggestion} from './BookTagPicker';
import {parseBookTags} from '../adapters/bookTags';
import React from 'react';
import { FileUpload } from '@flowstack-ui/brick';
import type Book from '../../models/Book';
import type { BookMetadataDraft } from '../adapters/bookMetadata';
import { Dialog } from '../overlays/Dialog';
import { Button, Field, Input, Textarea, Message, Select } from '../primitives/Controls';
import css from './LibraryTasks.module.css';
import {fillMissingBookMetadata,AiBookMetadata,BookMetadataAiOptions,BookMetadataSource} from '../adapters/aiBookMetadata';
export interface MetadataResult {
  name?: string;
  author?: string;
  publisher?: string;
  description?: string;
  cover?: string;
}
interface Props {
  book: Book;
  tagSuggestions?: BookTagSuggestion[];
  initialCover: string;
  onSave: (draft: BookMetadataDraft) => Promise<void>;
  onClose: () => void;
  onLookup: (name: string, author: string) => Promise<(MetadataResult & {
    key: string;
  })[]>;
  onAiFill?: (draft:BookMetadataDraft,signal:AbortSignal,options:BookMetadataAiOptions)=>Promise<AiBookMetadata>;
  locate?: () => Promise<void>;
  relink?: () => Promise<string | undefined>;
}
export function BookMetadataPanel({
  book,
  tagSuggestions=[],
  initialCover,
  onSave,
  onClose,
  onLookup,
  onAiFill,
  locate,
  relink
}: Props) {
  const initial = React.useMemo<BookMetadataDraft>(() => ({
    name: book.name || '',
    author: book.author || '',
    publisher: book.publisher || '',
    description: book.description || '',
    path: book.path || '',...(book.primaryCategory!==undefined?{primaryCategory:book.primaryCategory,categorySource:book.categorySource}:{})
  }), [book]);
  const [tagText,setTagText]=React.useState((book.tags||[]).join(', '));
  const [draft, setDraft] = React.useState(initial),
    [preview, setPreview] = React.useState(initialCover),
    [error, setError] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    [lookup, setLookup] = React.useState(false),
    [discard, setDiscard] = React.useState(false);
  const [source,setSource]=React.useState<BookMetadataSource>('auto'),[isbn,setIsbn]=React.useState(''),[sourceLink,setSourceLink]=React.useState<AiBookMetadata['_source']>();
  const [aiBusy,setAiBusy]=React.useState(false),[aiStatus,setAiStatus]=React.useState('');
  const aiAbort=React.useRef<AbortController|null>(null);
  const title = React.useRef<HTMLInputElement>(null),
    version = React.useRef(0),
    running = React.useRef(false);
  React.useEffect(() => {
    version.current++;
    aiAbort.current?.abort();setAiBusy(false);setAiStatus('');
    setDraft(initial);setTagText((book.tags||[]).join(', '));
    setPreview(initialCover);
    setError('');
    setBusy(false);
    running.current = false;
    return () => {
      version.current++;aiAbort.current?.abort();
    };
  }, [initial, initialCover]);
  const update = (key: keyof BookMetadataDraft, value: string) => setDraft(old => ({
    ...old,
    [key]: value
  }));
  const close = () => {
    if (busy) return;
    aiAbort.current?.abort();
    if (JSON.stringify(draft) !== JSON.stringify(initial)||tagText!==(book.tags||[]).join(', ')) setDiscard(true);else onClose();
  };
  const save = async () => {
    if (running.current || aiBusy) return;
    running.current = true;
    setBusy(true);
    setError('');
    const token = version.current;
    try {
      await onSave({...draft,tags:parseBookTags(tagText)});
      if (token === version.current) onClose();
    } catch (reason) {
      if (token === version.current) setError(reason instanceof Error ? reason.message : '图书信息保存失败');
    } finally {
      if (token === version.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };
  const fillWithAi=async(rewriteDescription=false)=>{
    if(!onAiFill||busy||aiAbort.current)return;
    const controller=new AbortController();aiAbort.current=controller;const token=version.current;
    setAiBusy(true);setError('');setAiStatus('');setSourceLink(undefined);
    try{const proposal=await onAiFill(draft,controller.signal,{source,isbn,rewriteDescription});
      if(token!==version.current||controller.signal.aborted)return;
      const next=fillMissingBookMetadata(draft,proposal);if(rewriteDescription&&proposal.description)next.description=proposal.description;setDraft(next);setSourceLink(proposal._source);
      setAiStatus((JSON.stringify(next)===JSON.stringify(draft)?'没有可补齐的空缺字段，可继续手动编辑。':'已生成待核对草稿。AI 信息可能有误，请核对后保存。')+(proposal._notice?' '+proposal._notice:''));
    }catch(reason){if(token===version.current&&!controller.signal.aborted)setError(reason instanceof Error?reason.message:'AI 补齐失败，请重试。');}
    finally{if(aiAbort.current===controller){aiAbort.current=null;if(token===version.current)setAiBusy(false);}}
  };
  const selectCover = (file?: File) => {
    if (!file) return;
    const token = version.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (token !== version.current) return;
      const value = String(reader.result || '');
      update('cover', value);
      setPreview(value);
    };
    reader.onerror = () => {
      if (token === version.current) setError('图片读取失败，请重新选择');
    };
    reader.readAsDataURL(file);
  };
  const revisions=(book as any).readerMetadataConflicts||[];
  const backup=(book as any).readerMetadataBackup;
  const applyVersion=(fields:any)=>{if(fields.tags)setTagText(fields.tags.join(', '));setDraft(old=>({...old,...fields}));setPreview(fields.cover||initialCover);};
  return <><Dialog open label="编辑图书信息" initialFocus={title} contentStyle={{width:"min(760px, calc(100vw - 32px))"}} onClose={close} footer={<><Button disabled={busy || aiBusy} onClick={close}>取消</Button><Button disabled={busy || aiBusy} variant="solid" tone="accent" onClick={save}>{busy ? '保存中…' : '保存信息'}</Button></>}><div className={css.form}>{revisions.length>1&&<section><Message>检测到多台设备同时修改。请选择一个版本，或手动整理后保存；保存会合并这些版本，历史文件仍保留。</Message>{revisions.map((r:any)=><Button key={r.revision} disabled={busy||aiBusy} onClick={()=>applyVersion(r.fields)}>{new Date(r.updatedAt).toLocaleString()} · {r.fields.name} · {r.fields.description.slice(0,24)}</Button>)}</section>}{backup&&<Button disabled={busy||aiBusy} onClick={()=>applyVersion(backup)}>将同步前的本机资料恢复到草稿</Button>}<div className={css.metadataTop}>
 <aside className={css.metadataCover} aria-label="图书封面">
 {preview ? <img className={css.cover} src={preview} alt="当前封面" /> : <div className={css.coverPlaceholder}>暂无封面</div>}<FileUpload.Root accept="image/*" maxFiles={1} disabled={busy || aiBusy} onFilesChange={files => selectCover(files[0])} onRejectedFilesChange={files => {
                if (files.length) setError('请选择有效的图片文件');
              }}><FileUpload.HiddenInput /><FileUpload.Trigger>更换封面</FileUpload.Trigger></FileUpload.Root>
 </aside><div className={css.metadataFields}><Field label="书名"><Input ref={title} disabled={busy || aiBusy} value={draft.name} onChange={e => update('name', e.currentTarget.value)} /></Field><Field label="作者"><Input disabled={busy || aiBusy} value={draft.author} onChange={e => update('author', e.currentTarget.value)} /></Field><Field label="出版社"><Input disabled={busy || aiBusy} value={draft.publisher} onChange={e => update('publisher', e.currentTarget.value)} /></Field></div></div><Select label="主分类" value={draft.primaryCategory||"未分类"} onChange={value=>{if(!busy&&!aiBusy)setDraft(old=>({...old,primaryCategory:value as PrimaryCategory,categorySource:"manual"}));}} options={[...PRIMARY_CATEGORIES,"未分类"].map(value=>({value,label:value}))}/><small>每本书只有一个主分类；跨领域关系用下方标签补充。</small><BookTagPicker value={tagText} onChange={setTagText} suggestions={tagSuggestions} disabled={busy||aiBusy}/><Field label="简介"><Textarea rows={5} disabled={busy || aiBusy} value={draft.description} onChange={e => update('description', e.currentTarget.value)} /></Field><details className={css.metadataTools} open={aiBusy||undefined}>
  <summary>查找与补全图书资料</summary>
  <div className={css.form}><div className={css.row}>
  <Button disabled={busy || aiBusy} onClick={() => setLookup(true)}>查找图书元数据</Button>
  </div>{onAiFill&&<><Select label="数据来源" value={source} onChange={value=>{if(!aiBusy&&!busy)setSource(value as BookMetadataSource);}} options={[{value:'auto',label:'智能匹配：书目来源优先'},{value:'ai',label:'AI 智能生成'},{value:'google',label:'从 Google Books 获取'},{value:'openlibrary',label:'从 Open Library 获取'}]}/><Input aria-label="ISBN（可选，用于匹配）" placeholder="ISBN（可选）" value={isbn} disabled={busy||aiBusy} onChange={e=>setIsbn(e.currentTarget.value)}/><Button disabled={busy} onClick={()=>{if(aiBusy){aiAbort.current?.abort();aiAbort.current=null;setAiBusy(false);}else void fillWithAi();}}>{aiBusy?'停止补齐':'AI 补齐空缺信息'}</Button>{draft.description.trim()&&<Button disabled={busy||aiBusy} onClick={()=>void fillWithAi(true)}>优化已有简介</Button>}<small>联网查询仅发送书名、作者或 ISBN。豆瓣需授权数据服务，暂未接入。</small></>}</div></details>{relink && <section className={css.form}><h3>图书文件</h3><p className={css.path}>{draft.path || '尚未关联文件'}</p><div className={css.row}>{locate && <Button disabled={busy || aiBusy} onClick={async () => {
              try {
                await locate();
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : '无法定位图书');
              }
            }}>在文件夹中显示</Button>}<Button disabled={busy || aiBusy} onClick={async () => {
              const token = version.current;
              try {
                const path = await relink();
                if (path && token === version.current) update('path', path);
              } catch (reason) {
                if (token === version.current) setError(reason instanceof Error ? reason.message : '无法关联文件');
              }
            }}>重新关联文件</Button></div></section>}{aiStatus&&<Message>{aiStatus}</Message>}{sourceLink&&<a href={sourceLink.url} target="_blank" rel="noreferrer">查看匹配来源：{sourceLink.label}</a>}{error && <Message error>{error}</Message>}</div></Dialog>{lookup && <MetadataSearchPanel initialName={draft.name} initialAuthor={draft.author} onLookup={onLookup} onClose={() => setLookup(false)} onApply={value => {
      setDraft(old => ({
        ...old,
        ...value
      }));
      if (value.cover) setPreview(value.cover);
      setLookup(false);
    }} />}<Dialog open={discard} label="放弃未保存的图书信息？" onClose={() => setDiscard(false)} footer={<><Button onClick={() => setDiscard(false)}>继续编辑</Button><Button tone="danger" onClick={onClose}>放弃修改</Button></>}>已保存的图书和阅读记录不会被删除。</Dialog></>;
}
export function MetadataSearchPanel({
  initialName,
  initialAuthor,
  onLookup,
  onApply,
  onClose
}: {
  initialName: string;
  initialAuthor: string;
  onLookup: Props['onLookup'];
  onApply: (result: MetadataResult) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(initialName),
    [author, setAuthor] = React.useState(initialAuthor),
    [results, setResults] = React.useState<(MetadataResult & {
      key: string;
    })[]>([]),
    [selected, setSelected] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const version = React.useRef(0);
  React.useEffect(() => () => {
    version.current++;
  }, []);
  const search = async () => {
    if (busy) return;
    if (!name.trim() && !author.trim()) {
      setError('请输入书名或作者');
      return;
    }
    const token = version.current;
    setBusy(true);
    setError('');
    setResults([]);
    setSelected('');
    try {
      const rows = await onLookup(name.trim(), author.trim());
      if (token === version.current) {
        setResults(rows);
        if (!rows.length) setError('没有找到匹配的元数据');
      }
    } catch (reason) {
      if (token === version.current) setError(reason instanceof Error ? reason.message : '元数据查询失败，请重试');
    } finally {
      if (token === version.current) setBusy(false);
    }
  };
  return <Dialog open label="查找图书元数据" onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button disabled={!selected || busy} variant="solid" tone="accent" onClick={() => {
      const row = results.find(item => item.key === selected);
      if (row) {
        const {
          key,
          ...metadata
        } = row;
        onApply(metadata);
      }
    }}>应用所选信息</Button></>}><div className={css.form}><Field label="查询书名"><Input disabled={busy} value={name} onChange={e => setName(e.currentTarget.value)} /></Field><Field label="查询作者"><Input disabled={busy} value={author} onChange={e => setAuthor(e.currentTarget.value)} /></Field><Button disabled={busy} onClick={search}>{busy ? '查询中…' : '查询'}</Button>{error && <Message error>{error}</Message>}{results.map(row => <Button key={row.key} aria-pressed={selected === row.key} onClick={() => setSelected(row.key)}>{row.name || '未命名图书'} · {row.author || '未知作者'}</Button>)}</div></Dialog>;
}
