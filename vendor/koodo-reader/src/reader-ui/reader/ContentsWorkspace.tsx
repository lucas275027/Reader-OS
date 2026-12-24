import React from 'react';
import type { ContentListProps } from '../../containers/lists/contentList/interface';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { buildContentsTree, createContentsCommands, currentContentsNode, flattenContents } from '../adapters/contentsCommands';
import { subscribeRendition } from '../adapters/readerEngine';
import { ContentsPanel } from './ContentsPanel';
import { Message } from '../primitives/Controls';
export function ContentsWorkspace(props:ContentListProps) {
 // htmlBook is published before Viewer finishes fonts and initial-location restore.
 // isReading becomes true only after that restore; do not race it with a jump.
 const rendition=props.isReading!==false&&props.htmlBook?.key===props.currentBook.key?props.htmlBook.rendition:null;
 const nodes=React.useMemo(()=>buildContentsTree(props.htmlBook?.chapters || []),[props.htmlBook]);
 const [current,setCurrent]=React.useState<string>(),[expanded,setExpanded]=React.useState<string[]>(()=>ConfigService.getReaderConfig('isExpandContent')==='yes'?flattenContents(nodes).filter(n=>n.children.length).map(n=>n.id):[]);
 const live=React.useRef(props),mounted=React.useRef(true),revealed=React.useRef(false);live.current=props;
 React.useEffect(()=>{revealed.current=false;setCurrent(undefined);setExpanded([]);},[props.currentBook.key]);
 React.useEffect(()=>{
  mounted.current=true;if(!rendition)return()=>{mounted.current=false;};
  const refresh=()=>{
   const node=currentContentsNode(nodes,rendition.getPosition() || {});
   setCurrent(node?.id);if(node&&!revealed.current){revealed.current=true;setExpanded(previous=>ConfigService.getReaderConfig('isExpandContent')==='yes'?flattenContents(nodes).filter(n=>n.children.length).map(n=>n.id):Array.from(new Set([...previous,...node.ancestors])));}
  };
  refresh();const stop=subscribeRendition(rendition,['rendered','page-changed'],refresh);
  return()=>{mounted.current=false;stop();};
 },[rendition,nodes]);
 const commands=React.useMemo(()=>createContentsCommands({rendition,
  readPosition:()=>rendition.getPosition(),
  isCurrent:()=>mounted.current&&live.current.isReading!==false&&live.current.currentBook.key===props.currentBook.key&&live.current.htmlBook?.rendition===rendition,
  onHistory:position=>live.current.handleJumpPosition(position),
  onSuccess:node=>{setCurrent(node.id);live.current.handleCurrentChapter(node.label);live.current.handleCurrentChapterIndex(node.index);}
 }),[rendition,props.currentBook.key]);
 if(!rendition)return <Message>正在准备章节目录…</Message>;
 return <ContentsPanel key={props.currentBook.key} nodes={nodes} current={current} expanded={expanded} onExpandedChange={ids=>{revealed.current=true;setExpanded(ids);ConfigService.setReaderConfig('isExpandContent',ids.length?'yes':'no');}} onJump={commands.jump}/>;
}
