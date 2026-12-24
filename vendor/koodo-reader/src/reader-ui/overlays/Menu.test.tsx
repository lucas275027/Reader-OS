import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {ReaderUiRoot} from '../ReaderUiRoot';
import {Menu} from './Menu';
declare const jest:any,it:any,expect:any;
jest.mock('@flowstack-ui/brick',()=>{
  const React=require('react');
  const Open=React.createContext(()=>{});
  const Pass=({children}:any)=><>{children}</>;
  return {DropdownMenu:{
    Root:({children,onOpenChange}:any)=><Open.Provider value={onOpenChange || (()=>{})}>{children}</Open.Provider>,
    Trigger:React.forwardRef(({children}:any,ref:any)=>{
      const open=React.useContext(Open);
      return React.cloneElement(children,{ref,onClick:()=>open(true)});
    }),
    Portal:Pass,Content:({children,side='bottom'}:any)=><div data-testid="menu" data-side={side}>{children}</div>,
    Item:Pass,ItemLabel:Pass,Separator:()=>null
  }};
});
it('passes the return-focus ref and selects the roomier side again on each opening',()=>{
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  const host=document.createElement('div');document.body.append(host);
  const root=createRoot(host),ref=React.createRef<HTMLElement>();
  try {
    act(()=>root.render(<ReaderUiRoot><Menu trigger={<button>操作</button>} triggerRef={ref} actions={[]}/></ReaderUiRoot>));
    const button=host.querySelector('button')!;
    expect(ref.current).toBe(button);
    button.getBoundingClientRect=()=>({top:window.innerHeight-50,bottom:window.innerHeight-20} as DOMRect);
    act(()=>button.click());
    expect(host.querySelector('[data-testid="menu"]')?.getAttribute('data-side')).toBe('top');
    button.getBoundingClientRect=()=>({top:20,bottom:50} as DOMRect);
    act(()=>button.click());
    expect(host.querySelector('[data-testid="menu"]')?.getAttribute('data-side')).toBe('bottom');
  } finally {act(()=>root.unmount());host.remove()}
});
