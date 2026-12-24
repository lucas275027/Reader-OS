import React from 'react';
/** Keep scrollbar geometry stable; only the thumb fades after scrolling stops. */
export function useScrollActivity(){
 const timers=React.useRef(new Map<HTMLElement,ReturnType<typeof setTimeout>>());
 React.useEffect(()=>{const pending=timers.current;return()=>{pending.forEach((timer,node)=>{clearTimeout(timer);node.removeAttribute('data-reader-scrolling');});pending.clear();};},[]);
 return React.useCallback((event:React.UIEvent)=>{const node=event.target;if(!(node instanceof HTMLElement))return;const previous=timers.current.get(node);if(previous)clearTimeout(previous);node.setAttribute('data-reader-scrolling','');timers.current.set(node,setTimeout(()=>{node.removeAttribute('data-reader-scrolling');timers.current.delete(node);},900));},[]);
}
