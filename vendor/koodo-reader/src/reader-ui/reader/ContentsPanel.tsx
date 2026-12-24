import React from 'react';
import { Tree } from '@flowstack-ui/brick';
import { Button, Input, Message } from '../primitives/Controls';
import { ContentsNode, flattenContents } from '../adapters/contentsCommands';
import css from './ContentsPanel.module.css';
import {NavigationSearchField} from './NavigationSearchSlot';
export function ContentsPanel({nodes,current,expanded,onExpandedChange,onJump}:{nodes:ContentsNode[];current?:string;expanded:string[];onExpandedChange:(ids:string[])=>void;onJump:(node:ContentsNode)=>Promise<void>}) {
 const [query,setQuery]=React.useState(''),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const mounted=React.useRef(true),pending=React.useRef(false);
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const flat=React.useMemo(()=>flattenContents(nodes),[nodes]);
 const contentsRef=React.useRef<HTMLElement|null>(null),revealed=React.useRef(false);
 const keepManualPosition=()=>{revealed.current=true;};
 const disclosureClick=React.useRef(false);
 const treeRef=React.useRef<HTMLDivElement|null>(null),pointerFocus=React.useRef(false);
 // Native mouse focus and Tree's initial-active reveal both happen before click.
 // Keep focus on the composite, but do not move the scrolled list under the pointer.
 const focusFromPointer=(event:React.PointerEvent<HTMLElement>)=>{
  if(event.pointerType!=='mouse'||event.button!==0)return;
  event.preventDefault();pointerFocus.current=true;
  try{treeRef.current?.focus({preventScroll:true});}finally{pointerFocus.current=false;}
 };
 React.useLayoutEffect(()=>{
  if(revealed.current||!current)return;
  const row=contentsRef.current?.querySelector<HTMLElement>('[aria-current="location"] > [data-slot="tree-item-content"]');
  if(!row)return;
  const scroller = row.closest<HTMLElement>('[data-reader-navigation-scroll]');
  if (scroller) {
   const viewport = scroller.getBoundingClientRect();
   const item = row.getBoundingClientRect();
   if (item.top < viewport.top || item.bottom > viewport.bottom) {
    scroller.scrollTop += item.top - viewport.top - (scroller.clientHeight - item.height) / 2;
   }
  } else {
   row.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
  }
  revealed.current=true;
 },[current,expanded,nodes]);
 const keyword=query.trim().toLocaleLowerCase(),results=keyword?flat.filter(n=>n.label.toLocaleLowerCase().includes(keyword)):nodes;
 const jump=async(value:string|string[]|null)=>{
  const node=flat.find(n=>n.id===value);if(!node||pending.current)return;
  pending.current=true;setBusy(true);setError('');
  try{await onJump(node);}catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'无法定位，请重试');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 // Pointer hover must not invoke Tree scroll-reveal; clicks and keyboard retain its focus/navigation behavior.
 const renderNode=(node:ContentsNode):React.ReactNode=><Tree.Item key={node.id} value={node.id} label={node.label} onPointerMove={event=>event.preventDefault()} onPointerLeave={event=>event.preventDefault()} expandable={!keyword&&!!node.children.length} aria-current={current===node.id?'location':undefined}><Tree.ItemContent><Tree.Indicator/><Tree.ItemText title={node.label}>{node.label}</Tree.ItemText></Tree.ItemContent>{!keyword&&!!node.children.length&&<Tree.Group>{node.children.map(renderNode)}</Tree.Group>}</Tree.Item>;
 return <section ref={contentsRef} className={css.contents} aria-label="章节浏览" onWheelCapture={keepManualPosition} onTouchMoveCapture={keepManualPosition} onPointerDownCapture={keepManualPosition}><NavigationSearchField><Input size="md" type="search" aria-label="搜索章节标题" placeholder="搜索章节标题" value={query} onChange={e=>setQuery(e.target.value)}/></NavigationSearchField><div className={css.actions}><span>{keyword?`找到 ${results.length} 个章节`:`共 ${flat.length} 个章节`}</span>{!keyword&&<div className={css.expandActions}><Button size="xs" variant="ghost" tone="neutral" onClick={()=>onExpandedChange(flat.filter(n=>n.children.length).map(n=>n.id))}>展开全部</Button><Button size="xs" variant="ghost" tone="neutral" onClick={()=>onExpandedChange([])}>收起全部</Button></div>}</div>{busy&&<Message>正在定位章节…</Message>}{error&&<Message error>{error}</Message>}{!results.length?<Message>{keyword?'没有匹配的章节':'本书暂无目录'}</Message>:<Tree.Root ref={treeRef} onClickCapture={event=>{disclosureClick.current=event.target instanceof Element&&!!event.target.closest('[data-slot="tree-indicator"]');}} onKeyDownCapture={()=>{disclosureClick.current=false;}} onPointerDownCapture={focusFromPointer} onFocus={event=>{if(pointerFocus.current)event.preventDefault();}} aria-label={keyword?'章节搜索结果':'章节目录'} value={current || null} onValueChange={value=>{if(!disclosureClick.current)void jump(value);}} expandedValue={keyword?[]:expanded} onExpandedValueChange={onExpandedChange} variant="plain" size="md">{results.map(renderNode)}</Tree.Root>}</section>;
}
