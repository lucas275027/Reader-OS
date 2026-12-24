import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {LibraryShell} from './LibraryShell';
import {LibrarySidebar,ReaderAppearanceSwitch} from './LibrarySidebar';
import {setLibraryCategory,useLibraryCategory} from './libraryCategory';
import {AppearanceProvider} from '../theme/AppearanceProvider';
declare const jest:any,it:any,expect:any;
jest.mock('../overlays/Drawer',()=>({Drawer:({open,children,onClose}:any)=>open?<div role="dialog"><button onClick={onClose}>关闭导航</button>{children}</div>:null}));

jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{getAllMapConfig:()=>({}),getAllListConfig:()=>[]}}));
jest.mock('../primitives/Controls',()=>({Button:({variant,size,startIcon,children,...props}:any)=><button {...props}>{startIcon}{children}</button>}));
jest.mock('@flowstack-ui/brick',()=>{const React=require('react');const C=React.createContext(null);return {Sidebar:{Root:({children,state,onStateChange,...p}:any)=><C.Provider value={{state,onStateChange}}><div>{children}</div></C.Provider>,Panel:({children,...p}:any)=><aside {...p}>{children}</aside>,Content:({children,...p}:any)=><div {...p}>{children}</div>,Trigger:({children,...p}:any)=>{const c=React.useContext(C);return <button {...p} aria-expanded={c?.state!=='rail'} onClick={()=>c?.onStateChange(c.state==='rail'?'expanded':'rail')}>{children}</button>},Main:({children}:any)=>children},ScrollArea:{Root:({children}:any)=><div>{children}</div>,Viewport:({children,...p}:any)=><div {...p}>{children}</div>},NavList:Object.fromEntries(['Root','List','Item','Section','SectionLabel','Link'].map(part=>[part,({children,active,startIcon,size,variant,...props}:any)=>part==='Link'?<a {...props} aria-current={active?'page':undefined}>{startIcon}{children}</a>:<div {...props}>{children}</div>])),ToggleGroup:{Root:({children,onValueChange}:any)=><div>{React.Children.map(children,(child:any)=>React.cloneElement(child,{onClick:()=>onValueChange(child.props.value)}))}</div>,Item:({value,...props}:any)=><button {...props}/>}}});
it('changes application appearance without rewriting legacy appSkin or paper settings',()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;localStorage.clear();const before=JSON.stringify({appSkin:'light',readerCenterContentThemeMode:'manual',readerCenterContentTheme:'sepia'});localStorage.setItem('readerConfig',before);const host=document.createElement('div');document.body.append(host);const root=createRoot(host);act(()=>root.render(<AppearanceProvider><ReaderAppearanceSwitch/></AppearanceProvider>));act(()=>(Array.from(host.querySelectorAll('button')).find(e=>e.getAttribute('aria-label')==='切换为 Dark 模式') as HTMLButtonElement).click());expect(localStorage.getItem('reader-os:appearance')).toBe('dark');expect(localStorage.getItem('readerConfig')).toBe(before);act(()=>root.unmount());host.remove()});

it('uses one icon theme control rather than two text selectors',()=>{const host=document.createElement('div'),root=createRoot(host);act(()=>root.render(<AppearanceProvider><ReaderAppearanceSwitch/></AppearanceProvider>));expect(host.querySelectorAll('button')).toHaveLength(1);expect(host.textContent).not.toMatch(/Light|Dark/);act(()=>root.unmount());});

it('routes a primary category to the library and resets it when choosing a main destination',()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;setLibraryCategory('');const host=document.createElement('div'),root=createRoot(host),select=jest.fn();function Category(){const [category]=useLibraryCategory();return <output>{category}</output>;}try{act(()=>root.render(<AppearanceProvider><LibrarySidebar section="plan" onSelect={select} onSettings={()=>{}}/><Category/></AppearanceProvider>));act(()=>(host.querySelector('[aria-label="按分类筛选：思维与战略"]') as HTMLAnchorElement).click());expect(select).toHaveBeenCalledWith('library');expect(host.querySelector('output')?.textContent).toBe('思维与战略');act(()=>(host.querySelector('[aria-label="我的书架"]') as HTMLAnchorElement).click());expect(host.querySelector('output')?.textContent).toBe('');}finally{act(()=>root.unmount());setLibraryCategory('');}});

it('collapses to an accessible icon rail and restores the saved sidebar state',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 localStorage.setItem('reader-os:sidebar-collapsed','false');
 const host=document.createElement('div');let root=createRoot(host);const select=jest.fn();
 const view=<AppearanceProvider><LibraryShell><LibrarySidebar section="library" onSelect={select} onSettings={()=>{}}/></LibraryShell></AppearanceProvider>;
 try{
  act(()=>root.render(view));
  const toggle=host.querySelector('[aria-label="收起侧栏"]') as HTMLButtonElement;
  expect(toggle).not.toBeNull();expect(toggle.getAttribute('aria-expanded')).toBe('true');
  act(()=>toggle.click());
  expect(host.querySelector('aside')?.getAttribute('data-collapsed')).toBe('true');
  expect(host.querySelector('[aria-label="展开侧栏"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="按分类筛选：思维与战略"]')).toBeNull();
  act(()=>(host.querySelector('[aria-label="最近阅读"]') as HTMLAnchorElement).click());expect(select).toHaveBeenCalledWith('recent');
  act(()=>root.unmount());root=createRoot(host);act(()=>root.render(view));
  expect(host.querySelector('aside')?.getAttribute('data-collapsed')).toBe('true');
  act(()=>(host.querySelector('[aria-label="展开侧栏"]') as HTMLButtonElement).click());
  expect(host.querySelector('aside')?.getAttribute('data-collapsed')).toBe('false');
 }finally{act(()=>root.unmount());localStorage.removeItem('reader-os:sidebar-collapsed');}
});

it('offers categories in the mobile drawer and closes it after navigation',()=>{
 const host=document.createElement('div'),root=createRoot(host),select=jest.fn();
 try{act(()=>root.render(<AppearanceProvider><LibraryShell><LibrarySidebar section="library" onSelect={select} onSettings={()=>{}}/></LibraryShell></AppearanceProvider>));
 act(()=>(host.querySelector('[aria-label="打开导航"]') as HTMLButtonElement).click());
 const dialog=host.querySelector('[role="dialog"]')!;expect(dialog).not.toBeNull();
 act(()=>(dialog.querySelector('[aria-label="按分类筛选：政治与制度"]') as HTMLAnchorElement).click());
 expect(select).toHaveBeenCalledWith('library');expect(host.querySelector('[role="dialog"]')).toBeNull();
 }finally{act(()=>root.unmount());setLibraryCategory('');}
});

it('keeps short and long custom shelf names in the mobile heading',()=>{
 const host=document.createElement('div'),root=createRoot(host);
 try{for(const name of ['工作书架','这个月为工作安排的公共政策与制度研究阅读书架']){
  act(()=>root.render(<AppearanceProvider><LibraryShell><LibrarySidebar section={'shelf:'+name} onSelect={()=>{}} onSettings={()=>{}}/></LibraryShell></AppearanceProvider>));
  expect(host.querySelector('header strong')?.textContent).toBe(name);
 }}finally{act(()=>root.unmount());}
});

it('starts new libraries in a compact rail without overwriting a saved expansion preference',()=>{
 const host=document.createElement('div'),root=createRoot(host);
 try{localStorage.removeItem('reader-os:sidebar-collapsed');
 act(()=>root.render(<AppearanceProvider><LibraryShell><LibrarySidebar section="library" onSelect={()=>{}} onSettings={()=>{}}/></LibraryShell></AppearanceProvider>));
 expect(host.querySelector('aside')?.getAttribute('data-collapsed')).toBe('true');
 }finally{act(()=>root.unmount());localStorage.removeItem('reader-os:sidebar-collapsed');}
});
