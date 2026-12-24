import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {ContentsPanel} from './ContentsPanel';
declare const jest:any, it:any, expect:any;
const mockReveal=jest.fn(),mockLeave=jest.fn();
jest.mock('@flowstack-ui/brick',()=>{
 const React=require('react'),Selection=React.createContext(()=>{});
 return {Tree:{
  Root:React.forwardRef(({children,onValueChange,onFocus,onPointerDownCapture,onClickCapture,onKeyDownCapture,value}:any,ref:any)=><Selection.Provider value={onValueChange}><div role="tree" tabIndex={0} ref={ref} onClickCapture={onClickCapture} onKeyDownCapture={onKeyDownCapture} onPointerDownCapture={onPointerDownCapture} onFocus={event=>{onFocus?.(event);if(!event.defaultPrevented)mockReveal(value);}}>{children}</div></Selection.Provider>),
  Item:({children,value,onPointerMove,onPointerLeave,'aria-current':current}:any)=>{
   const select=React.useContext(Selection);
   return <div role="treeitem" aria-current={current} onPointerMove={event=>{onPointerMove?.(event);if(!event.defaultPrevented)mockReveal(value);}} onPointerLeave={event=>{onPointerLeave?.(event);if(!event.defaultPrevented)mockLeave(value);}} onClick={()=>select(value)}>{children}</div>;
  },
  ItemContent:({children}:any)=><div data-slot="tree-item-content">{children}</div>,ItemText:({children}:any)=><span>{children}</span>,Indicator:()=><span data-slot="tree-indicator"/>,Group:({children}:any)=><div>{children}</div>
 }};
});
jest.mock('../primitives/Controls',()=>({Button:({children}:any)=><button>{children}</button>,Input:()=>null,Message:()=>null}));
jest.mock('./NavigationSearchSlot',()=>({NavigationSearchField:()=>null}));
it('keeps pointer movement from triggering tree scroll reveal while clicks still jump',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 mockReveal.mockClear();mockLeave.mockClear();
 const host=document.createElement('div'),root=createRoot(host),jump=jest.fn(async()=>{});
 const node={id:'chapter-1',label:'Chapter 1',href:'one.xhtml',index:1,ancestors:[],children:[]};
 try {
  await act(async()=>root.render(<ContentsPanel nodes={[node]} expanded={[]} onExpandedChange={()=>{}} onJump={jump}/>));
  const row=host.querySelector('[role=treeitem]')!;
  act(()=>Simulate.pointerMove(row));
  expect(mockReveal).not.toHaveBeenCalled();
  await act(async()=>Simulate.click(row));
  expect(jump).toHaveBeenCalledWith(node);
  act(()=>Simulate.pointerLeave(row));expect(mockLeave).not.toHaveBeenCalled();
 } finally {act(()=>root.unmount());}
});
it('reveals the current row once on open, updates its highlight without pulling back, and reveals again on reopen',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const original=HTMLElement.prototype.scrollIntoView,reveal=jest.fn();
 HTMLElement.prototype.scrollIntoView=reveal;
 const host=document.createElement('div'),root=createRoot(host);
 const nodes=[1,2].map(i=>({id:`chapter-${i}`,label:`Chapter ${i}`,href:`${i}.xhtml`,index:i,ancestors:[],children:[]}));
 const p={nodes,expanded:[],onExpandedChange:()=>{},onJump:async()=>{}};
 try {
  await act(async()=>root.render(<ContentsPanel {...p} current="chapter-1"/>));
  expect(reveal).toHaveBeenCalledTimes(1);
  expect(reveal.mock.instances[0]).toBe(host.querySelector('[aria-current="location"] > [data-slot="tree-item-content"]'));
  act(()=>Simulate.wheel(host.querySelector('[role=tree]')!));
  await act(async()=>root.render(<ContentsPanel {...p} current="chapter-2"/>));
  expect(reveal).toHaveBeenCalledTimes(1);
  expect(host.querySelector('[aria-current="location"]')?.textContent).toBe('Chapter 2');
  await act(async()=>root.render(<div>Closed</div>));
  await act(async()=>root.render(<ContentsPanel {...p} current="chapter-2"/>));
  expect(reveal).toHaveBeenCalledTimes(2);
 } finally {act(()=>root.unmount());HTMLElement.prototype.scrollIntoView=original;}
});
it('does not pull back if the user scrolls before the current chapter becomes available',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const original=HTMLElement.prototype.scrollIntoView,reveal=jest.fn();
 HTMLElement.prototype.scrollIntoView=reveal;
 const host=document.createElement('div'),root=createRoot(host);
 const node={id:'late',label:'Late',href:'late.xhtml',index:1,ancestors:[],children:[]};
 const p={nodes:[node],expanded:[],onExpandedChange:()=>{},onJump:async()=>{}};
 try {
  await act(async()=>root.render(<ContentsPanel {...p}/>));
  act(()=>Simulate.wheel(host.querySelector('[role=tree]')!));
  await act(async()=>root.render(<ContentsPanel {...p} current="late"/>));
  expect(reveal).not.toHaveBeenCalled();
  expect(host.querySelector('[aria-current="location"]')?.textContent).toBe('Late');
 } finally {act(()=>root.unmount());HTMLElement.prototype.scrollIntoView=original;}
});

it('focuses a mouse-clicked tree without revealing the old chapter before the click, while retaining keyboard focus reveal',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const original=HTMLElement.prototype.scrollIntoView;HTMLElement.prototype.scrollIntoView=jest.fn();mockReveal.mockClear();
 const host=document.body.appendChild(document.createElement('div')),root=createRoot(host),jump=jest.fn(async()=>{});
 const nodes=['2.1','10.1'].map((id,index)=>({id,label:id,href:`${id}.xhtml`,index,ancestors:[],children:[]}));
 try{
  await act(async()=>root.render(<ContentsPanel nodes={nodes} current="2.1" expanded={[]} onExpandedChange={()=>{}} onJump={jump}/>));
  const tree=host.querySelector('[role=tree]') as HTMLElement,row=host.querySelectorAll('[role=treeitem]')[1];
  const focus=jest.spyOn(tree,'focus');
  act(()=>Simulate.pointerDown(row,{pointerType:'mouse',button:0} as any));
  expect(document.activeElement).toBe(tree);expect(focus).toHaveBeenCalledWith({preventScroll:true});expect(mockReveal).not.toHaveBeenCalled();
  await act(async()=>Simulate.click(row));expect(jump).toHaveBeenCalledTimes(1);expect(jump).toHaveBeenCalledWith(nodes[1]);
  act(()=>{tree.blur();tree.focus();});expect(mockReveal).toHaveBeenCalledWith('2.1');
 }finally{act(()=>root.unmount());host.remove();HTMLElement.prototype.scrollIntoView=original;}
});

it('does not navigate when the disclosure indicator is clicked, while titles still navigate',async()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div'),root=createRoot(host),jump=jest.fn(async()=>{}),child={id:'child',label:'Child',href:'one.xhtml#child',index:0,ancestors:['parent'],children:[]},node={id:'parent',label:'Parent',href:'one.xhtml',index:0,ancestors:[],children:[child]};try{await act(async()=>root.render(<ContentsPanel nodes={[node]} expanded={['parent']} onExpandedChange={()=>{}} onJump={jump}/>));await act(async()=>Simulate.click(host.querySelector('[data-slot="tree-indicator"]')!));expect(jump).not.toHaveBeenCalled();await act(async()=>Simulate.click(host.querySelector('[data-slot="tree-item-content"] > span:last-child')!));expect(jump).toHaveBeenCalledWith(node);}finally{act(()=>root.unmount());}});
