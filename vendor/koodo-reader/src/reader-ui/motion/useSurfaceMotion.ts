import React from 'react';
/** Animate the existing surface; never remount reading state or queue navigation. */
export function useSurfaceMotion(key: string, fadeOnly = false) {
 const ref=React.useRef<HTMLDivElement>(null);
 React.useLayoutEffect(()=>{
  const node=ref.current,view=node?.ownerDocument.defaultView;
  const media=view?.matchMedia?.('(prefers-reduced-motion: reduce)');
  if(!node?.animate || media?.matches || document.documentElement.hasAttribute('data-reader-book-transition'))return;
  const animation=node.animate(fadeOnly ? [{opacity:.65},{opacity:1}] : [{opacity:.7,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
  const stop=()=>animation.cancel();
  media?.addEventListener?.('change',stop);
  return ()=>{stop();media?.removeEventListener?.('change',stop);};
 },[key,fadeOnly]);
 return ref;
}
