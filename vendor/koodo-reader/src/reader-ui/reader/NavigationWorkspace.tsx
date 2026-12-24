import {requestWeRead} from '../weread/weReadBridge';
import React from 'react';
import {Tabs} from '@flowstack-ui/brick';
import type {NavigationPanelProps} from '../../containers/panels/navigationPanel/interface';
import ContentList from '../../containers/lists/contentList';
import BookNavList from '../../containers/lists/navList';
import {ConfigService,HighlightUtil} from '../../assets/lib/kookit-extra-browser.min';
import {createNavigationCommands} from '../adapters/navigationCommands';
import {BookCover,BookProgress} from '../library/BookInspector';
import {NavigationSearch} from './NavigationSearch';
import {Message,Button} from '../primitives/Controls';
import css from './NavigationWorkspace.module.css';
import {NavigationSearchSlot} from './NavigationSearchSlot';
export const NAVIGATION_TABS=['contents','bookmarks','notes','highlights'] as const;
export function getNavigationTabForKey(tab:string,key:string):string|null {
 const i=NAVIGATION_TABS.indexOf(tab as any);if(i<0)return null;
 if(key==='Home')return NAVIGATION_TABS[0];if(key==='End')return NAVIGATION_TABS[3];
 return key==='ArrowLeft'?NAVIGATION_TABS[(i+3)%4]:key==='ArrowRight'?NAVIGATION_TABS[(i+1)%4]:null;
}
export function NavigationWorkspace(props:NavigationPanelProps) {
 const [weReadLinked,setWeReadLinked]=React.useState(false);
 React.useEffect(()=>{if(props.pane==='contents')return;let live=true;requestWeRead({action:'localLinks'}).then(r=>{if(live)setWeReadLinked(r.links.some((l:any)=>l.localMd5===props.currentBook.md5));},()=>{});return()=>{live=false;};},[props.currentBook.key,props.currentBook.md5,props.pane]);
 const [searchSlot,setSearchSlot]=React.useState<HTMLDivElement|null>(null);
 const [localTab,setTab]=React.useState('contents'),[error,setError]=React.useState('');
 const tab=props.requestedTab ?? localTab;
 const docked=Boolean(props.pane);
 const [contentsVisited,setContentsVisited]=React.useState(tab==='contents');
 React.useEffect(()=>{if(tab==='contents')setContentsVisited(true);},[tab]);
 const dockPanelProps=docked?{className:css.dockPanel,'data-reader-navigation-scroll':''}:{};
 const live=React.useRef(props),mounted=React.useRef(true);live.current=props;
 const rendition=props.htmlBook?.key===props.currentBook.key?props.htmlBook.rendition:null;
 React.useEffect(()=>{mounted.current=true;props.handleFetchBookmarks();return()=>{mounted.current=false;};},[props.currentBook.key]);
 const commands=React.useMemo(()=>createNavigationCommands({bookKey:props.currentBook.key,rendition,
  isCurrent:()=>mounted.current&&live.current.currentBook.key===props.currentBook.key&&live.current.htmlBook?.rendition===rendition,
  onHistory:position=>live.current.handleJumpPosition(position),
  searchStyle:()=>new HighlightUtil(ConfigService).buildSearchHighlightStyle(props.currentBook.format==='PDF'&&!ConfigService.getAllListConfig('convertPDFBooks').includes(props.currentBook.key),ConfigService.getReaderConfig('textOrientation')==='vertical')
 }),[props.currentBook.key,props.currentBook.format,rendition]);
 const tabs = [
   ['contents', '目录'], ['bookmarks', '书签'], ['notes', '笔记'],
   ['highlights', '划线'], ['search', '搜索'],
 ].filter(([id]) => props.pane === 'contents' ? ['contents', 'bookmarks', 'search'].includes(id)
   : props.pane === 'notes' ? ['notes', 'highlights'].includes(id) : true);
 const summary = <div className={css.bookSummary}>
   <div className={css.cover}><BookCover book={props.currentBook}/></div>
   <div>
     <h3>{props.currentBook.name}</h3><p>{props.currentBook.author || '未知作者'}</p>
     <BookProgress value={ConfigService.getAllMapConfig('recordLocation')?.[props.currentBook.key]?.percentage} label="当前图书阅读进度"/>
   </div>
 </div>;
 if (props.pane === 'notes') tabs.push(['info', '本书'], ['ask', '问书']);
 return <NavigationSearchSlot.Provider value={searchSlot}>
   <div className={css.workspace} data-navigation-pane={props.pane}>
     {!docked && <div ref={setSearchSlot} className={css.searchSlot}/>}
     {!props.pane && summary}
     {props.pane !== 'contents' && weReadLinked && <Button size="sm" variant="ghost" onClick={()=>window.dispatchEvent(new Event('reader-os:sync-weread'))}>同步微信读书笔记</Button>}
     <Tabs.Root className={docked ? css.dockTabs : undefined} value={tab} onValueChange={value=>{setTab(value);props.onTabChange?.(value);}}>
       <Tabs.List className={css.tabs} aria-label={props.pane === 'notes' ? '本书笔记与资料' : '阅读导航'}>
         {tabs.map(([value,label])=><Tabs.Trigger key={value} value={value}>{label}</Tabs.Trigger>)}
       </Tabs.List>
       {props.pane !== 'notes' && <>
         <Tabs.Content value="contents" inset="none" keepMounted={docked && contentsVisited} {...dockPanelProps}><ContentList/></Tabs.Content>
         <Tabs.Content value="search" inset="none" {...dockPanelProps}><NavigationSearch key={props.currentBook.key} commands={commands} request={props.searchRequest}/></Tabs.Content>
       </>}
       {tabs.filter(([id])=>['bookmarks','notes','highlights'].includes(id)).map(([value])=>
         <Tabs.Content key={value} value={value} inset="none" {...dockPanelProps}><BookNavList currentTab={value}/></Tabs.Content>
       )}
       {props.pane === 'notes' && <>
         <Tabs.Content value="info" inset="none" {...dockPanelProps}>{summary}<p className={css.meta}>{props.currentBook.format}</p></Tabs.Content>
         <Tabs.Content {...dockPanelProps} className={`${css.dockPanel} ${css.askTab}`} value="ask" inset="none">{props.ask}</Tabs.Content>
       </>}
     </Tabs.Root>
     {error&&<Message error>{error}</Message>}
     {!props.pane && <Button className={css.pinButton} size="sm" variant="ghost" tone="neutral" onClick={()=>{
       try {ConfigService.setReaderConfig('isNavLocked',props.isNavLocked?'no':'yes');props.handleNavLock(!props.isNavLocked);props.renderBookFunc();setError('');}
       catch(reason){setError(reason instanceof Error?reason.message:'更新导航固定状态失败');}
     }}>{props.isNavLocked?'取消固定导航布局':'固定导航布局'}</Button>}
   </div>
 </NavigationSearchSlot.Provider>;
}
