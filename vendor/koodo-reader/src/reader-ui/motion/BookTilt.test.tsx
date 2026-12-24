import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {BookTilt,BookTiltProvider} from './BookTilt';
declare const it:any,expect:any;
it('keeps covers static on touch/reduced motion and responds to preference changes',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const previous=window.matchMedia;let change=()=>{};
 const media={matches:false,addEventListener:(_:string,listener:()=>void)=>{change=listener;},removeEventListener:()=>{}};
 window.matchMedia=(()=>media) as any;
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
  act(()=>root.render(<BookTiltProvider><BookTilt enabled><span>Cover</span></BookTilt></BookTiltProvider>));
  expect(host.querySelector('.reader-cover-tilt')).toBeNull();
  act(()=>{media.matches=true;change();});expect(host.querySelector('.reader-cover-tilt')).not.toBeNull();
  act(()=>{media.matches=false;change();});expect(host.querySelector('.reader-cover-tilt')).toBeNull();
  expect(host.textContent).toBe('Cover');
 }finally{act(()=>root.unmount());host.remove();window.matchMedia=previous;}
});

it('can override reduced motion for mouse covers without enabling touch or changing system preferences',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const previous=window.matchMedia;
 localStorage.setItem('reader-os:cover-motion','on');
 window.matchMedia=((query:string)=>({matches:!query.includes('prefers-reduced-motion'),addEventListener:()=>{},removeEventListener:()=>{}})) as any;
 const host=document.createElement('div'),root=createRoot(host);
 try{
  act(()=>root.render(<BookTiltProvider><BookTilt enabled>Cover</BookTilt></BookTiltProvider>));
  expect(host.querySelector('.reader-cover-tilt')).not.toBeNull();
  act(()=>root.unmount());
  window.matchMedia=(()=>({matches:false,addEventListener:()=>{},removeEventListener:()=>{}})) as any;
  const touchRoot=createRoot(host);
  act(()=>touchRoot.render(<BookTiltProvider><BookTilt enabled>Cover</BookTilt></BookTiltProvider>));
  expect(host.querySelector('.reader-cover-tilt')).toBeNull();
  act(()=>touchRoot.unmount());
 }finally{localStorage.removeItem('reader-os:cover-motion');window.matchMedia=previous;}
});
it('keeps covers still when explicitly disabled even if system motion is allowed',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const previous=window.matchMedia;
 localStorage.setItem('reader-os:cover-motion','off');
 window.matchMedia=(()=>({matches:true,addEventListener:()=>{},removeEventListener:()=>{}})) as any;
 const host=document.createElement('div'),root=createRoot(host);
 try{act(()=>root.render(<BookTiltProvider><BookTilt enabled>Cover</BookTilt></BookTiltProvider>));expect(host.querySelector('.reader-cover-tilt')).toBeNull();}
 finally{act(()=>root.unmount());localStorage.removeItem('reader-os:cover-motion');window.matchMedia=previous;}
});
