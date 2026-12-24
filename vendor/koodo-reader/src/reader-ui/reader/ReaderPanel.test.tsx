import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {ReaderUiRoot} from '../ReaderUiRoot';
import {ReaderPanel} from './ReaderPanel';
declare const jest:any,it:any,expect:any;
jest.mock('@flowstack-ui/brick',()=>{
 const React=require('react');
 const Pass=({children}:any)=><>{children}</>;
 return {Drawer:{Root:({children,open}:any)=><div data-open={String(open)}>{children}</div>,Portal:Pass,Overlay:()=>null,Content:Pass,Header:Pass,Title:Pass,Close:Pass,Body:Pass,Branch:Pass},Button:React.forwardRef(({children,...props}:any,ref:any)=><button ref={ref} {...props}>{children}</button>)};
});
it('closes the public Drawer while retaining its last content for the exit, then uses fresh content on reopen',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 const render=(open:boolean,label:string)=>act(()=>root.render(<ReaderUiRoot><ReaderPanel open={open} label={label} onClose={()=>{}} style={{}} rail={<span>tools</span>}><p>{label} content</p></ReaderPanel></ReaderUiRoot>));
 try {
  render(true,'目录');render(false,'默认');
  expect(host.querySelector('[data-open]')?.getAttribute('data-open')).toBe('false');
  expect(host.textContent).toContain('目录 content');
  expect(host.textContent).not.toContain('tools');
  render(true,'AI');
  expect(host.textContent).toContain('AI content');
  expect(host.textContent).not.toContain('目录 content');
 }finally{act(()=>root.unmount());host.remove()}
});
it('starts each open session fresh without replacing an active task or interrupting its exit',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.body.appendChild(document.createElement('div')),root=createRoot(host);
 const render=(open:boolean,label:string)=>act(()=>root.render(<ReaderUiRoot><ReaderPanel open={open} label={label} onClose={()=>{}} style={{}} rail={null}><input defaultValue="keep"/></ReaderPanel></ReaderUiRoot>));
 try {
  render(true,'目录');const first=host.querySelector('[data-open]'),input=host.querySelector('input');
  render(true,'笔记');expect(host.querySelector('[data-open]')).toBe(first);expect(host.querySelector('input')).toBe(input);
  render(false,'笔记');expect(host.querySelector('[data-open]')).toBe(first);
  render(true,'目录');expect(host.querySelector('[data-open]')).not.toBe(first);
 }finally{act(()=>root.unmount());host.remove();}
});
