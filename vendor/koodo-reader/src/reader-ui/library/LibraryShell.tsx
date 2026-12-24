import React from 'react';
import {Sidebar} from '@flowstack-ui/brick';
const preferenceKey='reader-os:sidebar-collapsed';
const Context=React.createContext(false);
const MobileHeaderContext=React.createContext<{target:HTMLDivElement|null;setTarget:(target:HTMLDivElement|null)=>void}>({target:null,setTarget:()=>{}});
export const useMobileLibraryHeader=()=>React.useContext(MobileHeaderContext);
export function useLibraryPhone(){
 const [phone,setPhone]=React.useState(()=>window.matchMedia?.('(max-width:650px)').matches??window.innerWidth<=650);
 React.useEffect(()=>{const media=window.matchMedia?.('(max-width:650px)');const update=()=>setPhone(!!media?.matches);media?.addEventListener?.('change',update);return()=>media?.removeEventListener?.('change',update);},[]);
 return phone;
}
export function useSidebarCollapsed(){return React.useContext(Context);}
export function LibraryShell({children,...props}:React.HTMLAttributes<HTMLDivElement>){
 const [target,setTarget]=React.useState<HTMLDivElement|null>(null);
 const mobileHeader=React.useMemo(()=>({target,setTarget}),[target]);
 const [collapsed,setCollapsed]=React.useState(()=>{
  try{const saved=localStorage.getItem(preferenceKey);if(saved==='true'||saved==='false')return saved==='true';}catch{}
  return true;
 });
 return <MobileHeaderContext.Provider value={mobileHeader}><Context.Provider value={collapsed}><Sidebar.Root {...props} state={collapsed?'rail':'expanded'} collapsedState="rail" variant="floating" surface="transparent" onStateChange={state=>{
  const next=state!=='expanded';setCollapsed(next);
  try{localStorage.setItem(preferenceKey,String(next));}catch{}
 }}>{children}</Sidebar.Root></Context.Provider></MobileHeaderContext.Provider>;
}
export function LibraryMain({children,...props}:React.HTMLAttributes<HTMLElement>){return <Sidebar.Main asChild><main {...props}>{children}</main></Sidebar.Main>;}
