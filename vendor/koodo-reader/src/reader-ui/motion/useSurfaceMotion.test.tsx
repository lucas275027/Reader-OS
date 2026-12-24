import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {useSurfaceMotion} from './useSurfaceMotion';
declare const jest:any,it:any,expect:any;
it('cancels interrupted motion without remounting content and respects reduced motion',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div');document.body.append(host);
 const root=createRoot(host),cancel=jest.fn(),animate=jest.fn(()=>({cancel}));
 let reduced=false;
 const previous=window.matchMedia;
 window.matchMedia=(()=>({matches:reduced,addEventListener:()=>{},removeEventListener:()=>{}})) as any;
 function Probe({value}:{value:string}){const ref=useSurfaceMotion(value);return <div ref={ref}><input defaultValue="keep"/></div>}
 const previousAnimate=HTMLElement.prototype.animate;
 HTMLElement.prototype.animate=animate as any;
 try {
  act(()=>root.render(<Probe value="one"/>));
  const input=host.querySelector('input');
  expect(animate).toHaveBeenCalledTimes(1);
  act(()=>root.render(<Probe value="two"/>));
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(host.querySelector('input')).toBe(input);
  expect(animate).toHaveBeenCalledTimes(2);
  reduced=true;
  act(()=>root.render(<Probe value="three"/>));
  expect(cancel).toHaveBeenCalledTimes(2);
  expect(animate).toHaveBeenCalledTimes(2);
 } finally {act(()=>root.unmount());window.matchMedia=previous;HTMLElement.prototype.animate=previousAnimate;host.remove()}
});
