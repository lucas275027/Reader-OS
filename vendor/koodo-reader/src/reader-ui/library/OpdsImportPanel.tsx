import React from 'react';
import type { OPDSDialogState, OPDSCatalog, OPDSEntry, OPDSLink } from '../../components/dialogs/opdsDialog/interface';
import { Dialog } from '../overlays/Dialog';
import { Button, Input, Field, Message } from '../primitives/Controls';
import css from './LibraryTasks.module.css';
export function OpdsImportPanel(p: {
  state: OPDSDialogState;
  catalogs: OPDSCatalog[];
  patch: (next: Partial<OPDSDialogState>) => void;
  onClose: () => void;
  onBack: () => unknown;
  onOpen: (catalog: OPDSCatalog) => unknown;
  onEntry: (entry: OPDSEntry) => unknown;
  onSearch: () => unknown;
  onAdd: () => unknown;
  onTest: () => unknown;
  onRemove: (id: string) => void;
  links: OPDSLink[];
  onDownload: (link: OPDSLink) => unknown;
  renderCover: (entry: OPDSEntry) => React.ReactNode;
}) {
  const s = p.state,
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState(''),
    [removing, setRemoving] = React.useState<OPDSCatalog | null>(null);
  const run = async (job: () => unknown) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '操作失败，请重试');
    } finally {
      setBusy(false);
    }
  };
  const addTrigger = React.useRef<HTMLElement>(null),
    nameInput = React.useRef<HTMLInputElement>(null),
    wasAdding = React.useRef(s.isAddingCatalog);
  React.useEffect(() => {
    if (wasAdding.current !== s.isAddingCatalog) {
      (s.isAddingCatalog ? nameInput.current : addTrigger.current)?.focus();
      wasAdding.current = s.isAddingCatalog;
    }
  }, [s.isAddingCatalog]);
  const disabled = busy || s.isLoading || s.isTesting;
  const date = (value: string) => {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d.toLocaleDateString() : value;
  };
  return <><Dialog open label={s.view === 'catalog' ? '从 OPDS 导入' : s.view === 'detail' ? '图书详情' : s.currentFeed?.title || 'OPDS 目录'} onClose={() => {
      if (!busy) p.onClose();
    }} footer={<>{s.view !== 'catalog' && <Button disabled={disabled} onClick={() => run(p.onBack)}>返回上一级</Button>}{s.view === 'detail' && p.links.map((link, i) => <Button key={i} disabled={disabled} variant="solid" tone="accent" onClick={() => run(() => p.onDownload(link))}>导入 {link.type || '图书'}</Button>)}</>}><div className={css.form}>{(error || s.error) && <Message error>{error || s.error}</Message>}{s.view === 'catalog' ? <>{s.isAddingCatalog ? <><Field label="目录名称"><Input ref={nameInput} value={s.newCatalogTitle} onChange={e => p.patch({
                newCatalogTitle: e.currentTarget.value
              })} /></Field><Field label="目录地址"><Input type="url" value={s.newCatalogUrl} onChange={e => p.patch({
                newCatalogUrl: e.currentTarget.value
              })} /></Field><Field label="用户名（可选）"><Input autoComplete="off" value={s.newCatalogUsername} onChange={e => p.patch({
                newCatalogUsername: e.currentTarget.value
              })} /></Field><Field label="密码（可选）"><Input type="password" autoComplete="off" value={s.newCatalogPassword} onChange={e => p.patch({
                newCatalogPassword: e.currentTarget.value
              })} /></Field><div className={css.row}><Button disabled={disabled || !s.newCatalogUrl.trim()} onClick={() => run(p.onTest)}>测试连接</Button><Button disabled={disabled || !s.newCatalogUrl.trim()} variant="solid" tone="accent" onClick={() => run(p.onAdd)}>添加目录</Button><Button disabled={disabled} onClick={() => p.patch({
                isAddingCatalog: false
              })}>取消添加</Button></div></> : <Button ref={addTrigger} disabled={disabled} onClick={() => p.patch({
            isAddingCatalog: true
          })}>添加 OPDS 目录</Button>}{p.catalogs.map(catalog => <div key={catalog.id} className={css.shelfRow}><strong>{catalog.title}</strong><div className={css.shelfActions}><Button disabled={disabled} onClick={() => run(() => p.onOpen(catalog))}>浏览目录</Button>{!catalog.isBuiltIn && <Button disabled={disabled} tone="danger" onClick={() => setRemoving(catalog)}>移除目录</Button>}</div></div>)}</> : s.view === 'feed' ? <>{s.currentFeed?.searchTemplate && <div className={css.row}><Input aria-label="搜索 OPDS 目录" placeholder="搜索目录中的图书" value={s.searchQuery} onChange={e => p.patch({
              searchQuery: e.currentTarget.value
            })} onKeyDown={e => {
              if (e.key === 'Enter' && !disabled) run(p.onSearch);
            }} /><Button disabled={disabled || !s.searchQuery.trim()} onClick={() => run(p.onSearch)}>搜索</Button></div>}{s.isLoading ? <Message>正在加载目录…</Message> : !s.error && <>{!s.currentFeed?.entries.length && <Message>此目录没有图书。</Message>}{s.currentFeed?.entries.map((entry, i) => <div key={entry.id || i} className={css.shelfRow}><div className={css.form}><strong>{entry.title}</strong>{entry.authors.length > 0 && <p>{entry.authors.join('、')}</p>}</div><Button disabled={disabled} onClick={() => run(() => p.onEntry(entry))}>{entry.isNavigation ? '打开目录' : '查看图书'}</Button></div>)}</>}</> : s.selectedBook && <>{p.renderCover(s.selectedBook)}<h3>{s.selectedBook.title}</h3><p>{s.selectedBook.authors.join('、')}</p><p>{s.selectedBook.categories.join(' · ')}</p>{[['出版社', s.selectedBook.publisher], ['语言', s.selectedBook.language], ['出版日期', s.selectedBook.pubDate && date(s.selectedBook.pubDate)], ['更新日期', s.selectedBook.updated && date(s.selectedBook.updated)]].filter(([, v]) => v).map(([label, value]) => <p key={label}>{label}：{value}</p>)}<p>{s.selectedBook.summary}</p><p>{s.selectedBook.rights}</p>{!p.links.length && <Message>此图书没有可导入的文件格式。</Message>}</>}</div></Dialog>{removing && <Dialog open label="移除 OPDS 目录？" onClose={() => setRemoving(null)} footer={<><Button onClick={() => setRemoving(null)}>保留</Button><Button tone="danger" onClick={() => {
        p.onRemove(removing.id);
        setRemoving(null);
      }}>移除目录</Button></>}>将移除“{removing.title}”的目录配置，已导入图书会保留。</Dialog>}</>;
}
