import {animate} from 'motion/mini';
import {isBookMotionEnabled} from './coverMotionPreference';

type Cover = {key:string;bitmap?:HTMLCanvasElement;rect:DOMRect;viewport:string;scrollTop:number;transform:string};
let lastCover:Cover|undefined;
let cancelFlight:(()=>void)|undefined;
let cancelRestore:(()=>void)|undefined;
const viewport=()=>`${window.innerWidth}:${window.innerHeight}`;
const findCover=(key:string)=>Array.from(document.querySelectorAll<HTMLElement>('[data-reader-book-key]')).find(el=>el.dataset.readerBookKey===key);
function capture(key:string,texture:boolean):Cover|undefined {
 const node=findCover(key);
 if(!node)return;
 const rect=node.getBoundingClientRect();
 if(rect.width<=0 || rect.height<=0 || rect.bottom<=0 || rect.top>=window.innerHeight)return;
 const cover:Cover={key,rect,viewport:viewport(),scrollTop:document.querySelector('[data-reader-library-scroll]')?.scrollTop || 0,transform:getComputedStyle(node.querySelector<HTMLElement>('.reader-cover-tilt,.reader-cover-static')||node).transform||'none'};
 const image=node.querySelector('img');
 if(!texture || !image?.complete || !image.naturalWidth)return cover;
 try {
  const bitmap=document.createElement('canvas');
  bitmap.width=Math.min(720,Math.max(360,Math.ceil(rect.width*2)));bitmap.height=Math.round(bitmap.width*rect.height/rect.width);
  const context=bitmap.getContext('2d');if(!context)return cover;
  // Keep a decoded texture, never a route-owned blob URL or a snapshot of book text.
  const scale=Math.max(bitmap.width/image.naturalWidth,bitmap.height/image.naturalHeight);
  const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
  context.drawImage(image,(bitmap.width-width)/2,(bitmap.height-height)/2,width,height);
  cover.bitmap=bitmap;
 }catch{/* An unavailable cover must never prevent reading. */}
 return cover;
}
/** Wait for asynchronous shelf hydration independently of the short visual flight. */
function restoreShelf(cover:Cover) {
 let ready=false,stopped=false;
 const stop=()=>{if(stopped)return;stopped=true;observer.disconnect();window.clearTimeout(timeout);if(cancelRestore===stop)cancelRestore=undefined;};
 const restore=()=>{
  if(stopped)return;
  const scroll=document.querySelector<HTMLElement>('[data-reader-library-scroll]');
  const button=findCover(cover.key)?.closest('button');
  if(scroll)scroll.scrollTop=cover.scrollTop;
  if(scroll && button && ready){button.focus({preventScroll:true});stop();}
 };
 const observer=new MutationObserver(restore);
 observer.observe(document.body,{childList:true,subtree:true});
 const timeout=window.setTimeout(stop,2000);
 cancelRestore=stop;
 return ()=>{ready=true;restore();};
}
/** Routing is synchronous; the existing Motion driver owns only the cover's visual flight. */
export function transitionBook(key:string,direction:'open'|'close',navigate:()=>void):void {
 cancelRestore?.();cancelFlight?.();
 const enabled=isBookMotionEnabled();
 let cover:Cover|undefined;
 try{cover=direction==='open'?capture(key,enabled):lastCover;}catch{/* Ordinary routing fallback. */}
 if(direction==='open')lastCover=cover;
 const onComplete=direction==='close' && cover?.key===key?restoreShelf(cover):()=>{};
 if(!enabled || !cover?.bitmap || cover.key!==key || cover.viewport!==viewport()){
  try{navigate();}finally{onComplete();}return;
 }
 const {rect,bitmap}=cover;
 const layer=document.createElement('canvas');
 layer.width=bitmap.width;layer.height=bitmap.height;
 let textureReady=false;
 try{const context=layer.getContext('2d');if(context){context.drawImage(bitmap,0,0);textureReady=true;}}catch{/* Route outside this guard, exactly once. */}
 if(!textureReady){try{navigate();}finally{onComplete();}return;}
 layer.setAttribute('aria-hidden','true');layer.setAttribute('data-reader-cover-flight',direction);
 Object.assign(layer.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`});
 const root=document.documentElement;
 root.setAttribute('data-reader-book-transition',direction);document.body.append(layer);
 const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const controls:ReturnType<typeof animate>[]=[];
 let finished=false;
 const cleanup=()=>{
  if(finished)return;finished=true;
  controls.forEach(control=>control.cancel());layer.remove();media?.removeEventListener?.('change',cleanup);
  if(cancelFlight===cleanup){cancelFlight=undefined;root.removeAttribute('data-reader-book-transition');}
  onComplete();
 };
 cancelFlight=cleanup;media?.addEventListener?.('change',cleanup);
 // A bounded move near the source keeps cover identity visible; no blank paper or hinge.
 const neutral='perspective(1600px) translateY(0px) scale(1)';
 const lifted='perspective(1600px) translateY(-6px) scale(1.06)';
 const duration=direction==='open'?.24:.20;
 try{
  const flight=animate(layer,{transform:direction==='open'?[cover.transform,lifted]:[lifted,neutral],opacity:direction==='open'?[1,0]:[0,1]},
   {duration,ease:[.16,1,.3,1]});
  controls.push(flight);void flight.then(cleanup,cleanup);
 }catch{cleanup();}
 // Exactly one navigation; animation failures and reader parsing never gate it.
 try{navigate();}catch(error){cleanup();cancelRestore?.();throw error;}
}
