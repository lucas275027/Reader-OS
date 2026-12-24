import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {NavigationSearch} from './NavigationSearch';
declare const it:any,expect:any,jest:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
jest.mock('../primitives/Controls',()=>({Button:({children,...props}:any)=><button {...props}>{children}</button>,Input:require('react').forwardRef((props:any,ref:any)=><input ref={ref} {...props}/>),Message:({children,error}:any)=><p role={error?'alert':'status'}>{children}</p>}));
it('ignores cancelled/stale results, shows retry errors and renders search excerpts as text',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);let resolve:any;
 const commands={search:jest.fn().mockImplementationOnce(()=>new Promise(r=>resolve=r)).mockRejectedValueOnce(new Error('索引失败')).mockResolvedValue([{cfi:JSON.stringify({chapterTitle:'第一章'}),excerpt:'<img src=x onerror=bad()>正文'}]),jump:jest.fn().mockRejectedValueOnce(new Error('定位失败')).mockResolvedValue(undefined)};
 await act(async()=>root.render(<NavigationSearch commands={commands}/>));
 const input=()=>el.querySelector('input')!,form=()=>el.querySelector('form')!,button=(text:string)=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent===text)!;
 await act(async()=>Simulate.change(input(),{target:{value:'旧词'}} as any));
 await act(async()=>Simulate.submit(form()));
 await act(async()=>Simulate.change(input(),{target:{value:'新词'}} as any));
 await act(async()=>resolve([{excerpt:'过期结果'}]));expect(el.textContent).not.toContain('过期结果');
 await act(async()=>Simulate.submit(form()));expect(el.querySelector('[role="alert"]')?.textContent).toBe('索引失败');
 await act(async()=>Simulate.submit(form()));expect(el.textContent).toContain('找到 1 处结果');expect(el.querySelector('img')).toBeNull();expect(el.textContent).toContain('<img src=x onerror=bad()>正文');
 await act(async()=>Simulate.click(button('前往第 1 处结果')));expect(el.textContent).toContain('定位失败');
 await act(async()=>Simulate.click(button('前往第 1 处结果')));expect(commands.jump).toHaveBeenCalledTimes(2);
 await act(async()=>root.unmount());el.remove();
});

it('receives selected text through the public request and searches without legacy DOM clicks',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),commands={search:jest.fn().mockResolvedValue([]),jump:jest.fn()};
 await act(async()=>root.render(<NavigationSearch commands={commands} request={{keyword:'所选原文',run:true,id:1}}/>));
 expect(el.querySelector('input')?.value).toBe('所选原文');expect(commands.search).toHaveBeenCalledWith('所选原文');expect(document.activeElement).toBe(el.querySelector('input'));
 expect(el.textContent).toContain('没有找到匹配内容');await act(async()=>root.unmount());el.remove();
});
