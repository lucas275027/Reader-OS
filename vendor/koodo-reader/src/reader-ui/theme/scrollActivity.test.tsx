import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {useScrollActivity} from './scrollActivity';
declare const jest:any,it:any,expect:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
it('shows scroll feedback during activity, delays hiding on repeat scroll and clears timers on unmount',()=>{
 jest.useFakeTimers();const el=document.createElement('div'),root=createRoot(el);
 function View(){const handle=useScrollActivity();return <div onScrollCapture={handle}><div data-testid="scroll"/></div>;}
 act(()=>root.render(<View/>));const node=el.querySelector('[data-testid="scroll"]')!;
 act(()=>node.dispatchEvent(new Event('scroll',{bubbles:false})));
 expect(node.hasAttribute('data-reader-scrolling')).toBe(true);
 act(()=>jest.advanceTimersByTime(800));act(()=>node.dispatchEvent(new Event('scroll',{bubbles:false})));
 act(()=>jest.advanceTimersByTime(800));expect(node.hasAttribute('data-reader-scrolling')).toBe(true);
 act(()=>jest.advanceTimersByTime(100));expect(node.hasAttribute('data-reader-scrolling')).toBe(false);
 act(()=>node.dispatchEvent(new Event('scroll',{bubbles:false})));
 act(()=>root.unmount());expect(node.hasAttribute('data-reader-scrolling')).toBe(false);expect(jest.getTimerCount()).toBe(0);jest.useRealTimers();
});
