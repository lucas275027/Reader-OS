import React from 'react';
import { Toolbar } from '@flowstack-ui/brick';
import { Button, Message } from '../primitives/Controls';
import { ReaderIcon } from '../primitives/ReaderIcon';
import { useAppearance } from '../theme/AppearanceProvider';
import css from './ReaderChrome.module.css';
export type ReadingPanel = 'contents' | 'ai' | 'notes' | 'speech' | 'appearance' | 'more';
const actions: {id: ReadingPanel; label: string; icon: string}[] = [
  {id:'contents',label:'目录',icon:'list'},
  {id:'ai',label:'AI 问书',icon:'spark'},
  {id:'notes',label:'笔记',icon:'knowledge'},
  {id:'speech',label:'朗读',icon:'headphones'},
  {id:'appearance',label:'字体与排版',icon:'type'},
  {id:'more',label:'更多阅读操作',icon:'more'},
];
export interface ReaderRailProps {
  active: ReadingPanel | null;
  onSelect: (panel: ReadingPanel, trigger: HTMLButtonElement) => void;
  speechStatus?: string;
  orientation?: 'vertical' | 'horizontal';
  contentsOpen?: boolean;
  documentTools?: boolean;
}
export function ReaderToolRail({active,onSelect,orientation='vertical',contentsOpen=false,documentTools=false,speechStatus='未开始'}:ReaderRailProps) {
  const {mode,setMode}=useAppearance();
  const playbackId=React.useId();
  const hasPlayback=speechStatus!=='未开始';
  return <div className={css.toolbarDock}><Toolbar.Root orientation={orientation} variant="plain" ariaLabel="阅读工具栏" className={css.toolbar}>
    {actions.filter(action=>!documentTools || ["appearance", "speech", "more"].includes(action.id)).map(action=><Toolbar.Button key={action.id} data-reader-command={action.id} title={action.id==='speech'?`朗读 · ${speechStatus}`:action.label} aria-label={action.label} aria-describedby={action.id==='speech'&&hasPlayback?playbackId:undefined} data-playback-state={action.id==='speech'&&hasPlayback?speechStatus:undefined} aria-expanded={active===action.id || (action.id==='contents' && contentsOpen)} onClick={event=>onSelect(action.id,event.currentTarget as HTMLButtonElement)}><ReaderIcon name={action.icon}/>{action.id==='speech'&&hasPlayback&&<span id={playbackId} role="status" className={css.playbackBadge}>{speechStatus}</span>}</Toolbar.Button>)}
    <Toolbar.Button title={mode==='dark'?'切换到浅色模式':'切换到深色模式'} aria-label={mode==='dark'?'切换到浅色模式':'切换到深色模式'} onClick={()=>setMode(mode==='dark'?'light':'dark')}><ReaderIcon name={mode==='dark'?'sun':'moon'}/></Toolbar.Button>
  </Toolbar.Root></div>;
}
export function ReaderChrome({
  title,
  chapter,
  percentage,
  active,
  blocked = false,
  bookmark,
  fullscreen,
  onBack,
  onSelect,
  onPrevious,
  onNext,
  onProgress,
  progressOpen = false,
  speechStatus = "未开始",
  footer,
  railHidden = false,
  docked = false,
  contentsOpen = false,
  inspectorOpen = false
}: {
  title: string;
  chapter: string;
  percentage: number;
  active: ReadingPanel | null;
  blocked?: boolean;
  bookmark?: React.ReactNode;
  fullscreen?: React.ReactNode;
  onBack: () => void;
  onSelect: (panel: ReadingPanel, trigger: HTMLButtonElement) => void;
  onPrevious: () => Promise<unknown>;
  onNext: () => Promise<unknown>;
  onProgress: (trigger: HTMLButtonElement) => void;
  progressOpen?: boolean;
  speechStatus?: string;
  railHidden?: boolean;
  docked?: boolean;
  contentsOpen?: boolean;
  inspectorOpen?: boolean;
  footer?: React.ReactNode;
}) {
  const [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const inFlight = React.useRef(false),
    mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const turn = async (command: () => Promise<unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await command();
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : '翻页失败，请重试');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const percent = Math.max(0, Math.min(100, Math.round(percentage * 100))) || 0;
  return <><header className={css.header} data-reader-document-toolbar={docked || undefined}>
    <Button variant="ghost" aria-label="回到书库" disabled={blocked} onClick={onBack}><ReaderIcon name={docked ? "previous" : "library"} /></Button>
    {docked && <Button variant="ghost" tone="neutral" title="切换章节目录" aria-label="目录" aria-expanded={contentsOpen} aria-controls={contentsOpen ? "reader-contents-dock" : undefined} disabled={blocked} data-reader-command="contents" onClick={event=>onSelect("contents",event.currentTarget as HTMLButtonElement)}><ReaderIcon name="list" /></Button>}
    <div className={css.bookTitle}><strong title={title}>{title}</strong>{chapter && <span aria-label="当前章节" title={chapter}>{chapter}</span>}</div>
    <div className={css.headerActions}>
      {docked && !blocked && <div data-reader-toolbar-primary="" className={css.headerTools} hidden={railHidden}>
        <ReaderToolRail active={active} documentTools onSelect={onSelect} orientation="horizontal" speechStatus={speechStatus}/>
      </div>}
      {bookmark}{fullscreen}
      {docked && <Button variant="ghost" tone="neutral" title="切换读书笔记" aria-label="笔记" aria-expanded={inspectorOpen} aria-controls={inspectorOpen ? "reader-context-dock" : undefined} disabled={blocked} data-reader-command="notes" onClick={event=>onSelect(active === "ai" ? "ai" : "notes",event.currentTarget as HTMLButtonElement)}><ReaderIcon name="knowledge"/></Button>}
    </div>
  </header>
  {!docked && !blocked && <div data-reader-toolbar-primary="" hidden={railHidden}><ReaderToolRail active={active} onSelect={onSelect} speechStatus={speechStatus}/></div>}
  <nav className={`${css.pageNavigation}${footer?' '+css.edgeNavigation:''}`} hidden={blocked} aria-label="翻页与进度">
    <Button className={css.previousPage} startIcon={<ReaderIcon name="previous"/>} shape="pill" size="sm" tone="neutral" aria-label="上一页" disabled={busy} onClick={()=>{void turn(onPrevious);}}>{footer?null:'上一页'}</Button>
    {!footer && <Button className={css.pageProgress} variant="ghost" size="sm" aria-label={`阅读进度 ${percent}%`} aria-expanded={progressOpen} onClick={event=>onProgress(event.currentTarget as HTMLButtonElement)}>{percent}%</Button>}
    <Button className={css.nextPage} endIcon={<ReaderIcon name="next"/>} shape="pill" size="sm" tone="neutral" aria-label="下一页" disabled={busy} onClick={()=>{void turn(onNext);}}>{footer?null:'下一页'}</Button>
  </nav>
  {footer}
  {error && <div className={css.navigationError}><Message error>{error}</Message><Button onClick={() => setError('')}>关闭提示</Button></div>}</>;
}
