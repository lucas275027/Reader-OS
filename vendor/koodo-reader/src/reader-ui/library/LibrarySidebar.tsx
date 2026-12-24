import React from 'react';
import {useSidebarCollapsed,useMobileLibraryHeader} from './LibraryShell';
import { NavList, Sidebar, ScrollArea } from '@flowstack-ui/brick';
import { useAppearance } from '../theme/AppearanceProvider';
import {Drawer} from '../overlays/Drawer';
import { Button } from '../primitives/Controls';
import { ReaderIcon } from '../primitives/ReaderIcon';
import css from './LibraryWorkspace.module.css';
export function ReaderAppearanceSwitch() {
  const {
    mode,
    setMode
  } = useAppearance();
  return <Button variant="ghost" size="sm" className={css.themeIcon} title={mode === 'dark' ? '切换为 Light 模式' : '切换为 Dark 模式'} aria-label={mode === 'dark' ? '切换为 Light 模式' : '切换为 Dark 模式'} onClick={()=>setMode(mode === 'dark' ? 'light' : 'dark')}><ReaderIcon name={mode==='dark'?'sun':'moon'}/></Button>;
}
const [home,library,weread,plan,knowledge] = [
  {id:'home',label:'首页',icon:'home',href:'#/manager/home'},
  {id:'library',label:'我的书架',icon:'library',href:'#/manager/books'},
  {id:'weread',label:'微信读书',icon:'book',href:'#/manager/weread'},
  {id:'plan',label:'阅读计划',icon:'spark',href:'#/manager/plan'},
  {id:'knowledge',label:'我的笔记',icon:'knowledge',href:'#/manager/highlight'}
] as const;
const destinations = [home,library,weread,plan,knowledge];
const libraryViews = ['library','recent','favorite'];
export function LibrarySidebar({section,onSelect,onSettings}:{section:string;onSelect:(section:string)=>void;onSettings:()=>void}) {
  const {setTarget}=useMobileLibraryHeader();
  const libraryPage=['home','library','recent','favorite'].includes(section)||section.startsWith('shelf:');
  const collapsed=useSidebarCollapsed();
  const [mobileOpen,setMobileOpen]=React.useState(false);
  const mobileTrigger=React.useRef<HTMLButtonElement>(null);
  React.useEffect(()=>{
    const media=window.matchMedia?.('(max-width: 650px)');
    const close=()=>{if(!media?.matches)setMobileOpen(false);};
    media?.addEventListener?.('change',close);
    return()=>media?.removeEventListener?.('change',close);
  },[]);
  const select = (id:string) => {
    onSelect(id);
    setMobileOpen(false);
  };
  const activeSection = libraryViews.includes(section)||section.startsWith('shelf:') ? 'library' : section;
  const current = section.startsWith('shelf:') ? section.slice(6)
    : section==='recent' ? '最近阅读'
    : section==='favorite' ? '收藏'
    : destinations.find(item=>item.id===section)?.label||'我的书架';
  const link = (item:typeof destinations[number]) => (
    <NavList.Item key={item.id}>
      <NavList.Link aria-label={item.label} title={item.label} href={item.href} active={activeSection===item.id}
        startIcon={<ReaderIcon name={item.icon}/>} onClick={e=>{e.preventDefault();select(item.id);}}>
        <span className={css.navLabel}>{item.label}</span>
      </NavList.Link>
    </NavList.Item>
  );
  const navigation = (expanded:boolean) => (
    <NavList.Root size="md" variant="soft" tone="accent" className={css.navigation}>
      <NavList.List>{link(home)}</NavList.List>
      <NavList.Section className={css.navigationGroup}>
        {expanded&&<NavList.SectionLabel className={css.navSectionLabel}>书源</NavList.SectionLabel>}
        <NavList.List>{[library,weread].map(link)}</NavList.List>
      </NavList.Section>
      <NavList.Section className={css.navigationGroup}>
        {expanded&&<NavList.SectionLabel className={css.navSectionLabel}>阅读与笔记</NavList.SectionLabel>}
        <NavList.List>{[plan,knowledge].map(link)}</NavList.List>
      </NavList.Section>
    </NavList.Root>
  );
  return <><Sidebar.Panel className={css.sidebar} data-collapsed={collapsed} aria-label="Reader OS 主导航"><div className={css.brandRow}><strong className={css.wordmark}>Reader OS</strong><div className={css.brandActions}><ReaderAppearanceSwitch/><Sidebar.Trigger className={css.collapseButton} aria-label={collapsed?'展开侧栏':'收起侧栏'} title={collapsed?'展开侧栏':'收起侧栏'}><ReaderIcon name={collapsed?'next':'previous'}/></Sidebar.Trigger></div></div><Sidebar.Content className={css.sidebarContent}><ScrollArea.Root className={css.sidebarScroll} scrollbarVisibility="interaction"><ScrollArea.Viewport className={css.sidebarViewport}>{navigation(!collapsed)}</ScrollArea.Viewport></ScrollArea.Root></Sidebar.Content><div className={css.footerActions}><Button className={css.settingsButton} title="设置" aria-label="设置" variant="ghost" tone="neutral" startIcon={<ReaderIcon name="settings"/>} onClick={onSettings}><span className={css.navLabel}>设置</span></Button></div></Sidebar.Panel>
  <header className={css.mobileHeader}><Button ref={mobileTrigger} variant="ghost" aria-label="打开导航" onClick={()=>setMobileOpen(true)}><ReaderIcon name="menu"/></Button><strong>{current}</strong>{libraryPage?<div ref={setTarget} className={css.mobileHeaderTools}/>:<ReaderAppearanceSwitch/>}</header>
  <nav className={css.mobileTabs} aria-label="主要功能">{destinations.map(item=><Button key={item.id} variant="ghost" aria-current={activeSection===item.id?'page':undefined} onClick={()=>select(item.id)}><span className={css.tabContent}><ReaderIcon name={item.icon}/><span>{item.id==='library'?'书架':item.label}</span></span></Button>)}</nav>
  <Drawer open={mobileOpen} label="导航" triggerRef={mobileTrigger} onClose={()=>setMobileOpen(false)}><div className={css.mobileDrawer}>{navigation(true)}<ReaderAppearanceSwitch/><Button variant="ghost" startIcon={<ReaderIcon name="settings"/>} onClick={()=>{setMobileOpen(false);onSettings();}}>设置</Button></div></Drawer></>;
}
