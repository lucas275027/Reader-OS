import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {CoverMotionControl} from './CoverMotionControl';
import {BookTilt,BookTiltProvider} from '../motion/BookTilt';
declare const jest:any,it:any,expect:any;
jest.mock('../primitives/Controls',()=>({Select:({label,value,onChange,options}:any)=><select aria-label={label} value={value} onChange={e=>onChange(e.currentTarget.value)}>{options.map((o:any)=><option key={o.value} value={o.value}>{o.label}</option>)}</select>,Message:({children}:any)=><p role="status">{children}</p>}));
it('updates covers immediately and remembers the plugin-only override across remounts',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const previous=window.matchMedia;
 localStorage.removeItem('reader-os:cover-motion');
 window.matchMedia=((query:string)=>({matches:!query.includes('prefers-reduced-motion'),addEventListener:()=>{},removeEventListener:()=>{}})) as any;
 const host=document.createElement('div');let root=createRoot(host);
 const view=<BookTiltProvider><CoverMotionControl/><BookTilt enabled>Cover</BookTilt></BookTiltProvider>;
 try{
  act(()=>root.render(view));
  const select=host.querySelector('select')!;
  expect(select.value).toBe('system');expect(host.querySelector('.reader-cover-tilt')).toBeNull();
  act(()=>{select.value='on';select.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(host.querySelector('.reader-cover-tilt')).not.toBeNull();expect(localStorage.getItem('reader-os:cover-motion')).toBe('on');
  act(()=>root.unmount());root=createRoot(host);act(()=>root.render(view));
  expect(host.querySelector('select')!.value).toBe('on');expect(host.querySelector('.reader-cover-tilt')).not.toBeNull();
  act(()=>{const current=host.querySelector('select')!;current.value='off';current.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(host.querySelector('.reader-cover-tilt')).toBeNull();expect(localStorage.getItem('reader-os:cover-motion')).toBe('off');
 }finally{act(()=>root.unmount());localStorage.removeItem('reader-os:cover-motion');window.matchMedia=previous;}
});
