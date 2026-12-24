import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {AiPanel} from './AiPanel';
declare const it:any,expect:any,jest:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
jest.mock('../primitives/Controls',()=>{const React=require('react');return {Button:({children,size,tone,variant,...props}:any)=><button {...props}>{children}</button>,Textarea:React.forwardRef(({autoResize,minRows,maxRows,...props}:any,ref:any)=><textarea {...props} ref={ref}/>),Select:()=>null,Field:({children,label}:any)=><label>{label}{children}</label>,Message:({children,error}:any)=><p role={error?'alert':'status'}>{children}</p>};});
jest.mock('../overlays/Menu',()=>({Menu:({trigger,actions}:any)=><div>{trigger}{actions.map((a:any)=><button key={a.id} onClick={a.onSelect}>{a.label}</button>)}</div>}));
jest.mock('../overlays/Dialog',()=>({Dialog:({open,label,children,footer}:any)=>open?<div role="dialog" aria-label={label}>{children}{footer}</div>:null}));
function props():any{return {bookTitle:'测试书',chapter:'第一章',selectedText:'',messages:[],configured:true,busy:false,error:'',question:'尚未发送的草稿',embedded:true,canConfigure:true,service:'',services:[],conversationRef:React.createRef(),inputRef:React.createRef(),onSend:jest.fn(),onRetry:jest.fn(),onStop:jest.fn(),onRefresh:jest.fn(),onConfigure:jest.fn(),onQuestion:jest.fn(),onRemoveSelection:jest.fn(),onCopy:jest.fn(),onExport:jest.fn(),onPoster:jest.fn(),onDelete:jest.fn(),onClear:jest.fn(),hasAnswer:false};}
it('shows configuration recovery, retains failure draft and supports retry, IME and explicit submit',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),p=props();
 await act(async()=>root.render(<AiPanel {...p} configured={false} configurationError="连接超时"/>));expect(el.textContent).toContain('连接超时');
 const button=(text:string)=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent===text)!;
 await act(async()=>Simulate.click(button('重新检查配置')));expect(p.onRefresh).toHaveBeenCalledTimes(1);
 await act(async()=>root.render(<AiPanel {...p} error="网络失败" failedQuestion="上次问题"/>));expect(el.querySelector('textarea')?.value).toBe('尚未发送的草稿');
 await act(async()=>Simulate.click(button('重试上次问题')));expect(p.onRetry).toHaveBeenCalledTimes(1);
 await act(async()=>Simulate.keyDown(el.querySelector('textarea')!,{key:'Enter',nativeEvent:{isComposing:true}} as any));expect(p.onSend).not.toHaveBeenCalled();
 await act(async()=>Simulate.submit(el.querySelector('form')!));expect(p.onSend).toHaveBeenCalledWith('尚未发送的草稿');await act(async()=>root.unmount());el.remove();
});
it('sanitizes answers and reports copy errors without claiming success',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),p=props();p.messages=[{role:'assistant',content:'<img src="x" onerror="bad()"><a href="javascript:bad()">链接</a>\n\n**回答**'}];p.hasAnswer=true;p.onCopy.mockRejectedValue(new Error('剪贴板不可用'));
 await act(async()=>root.render(<AiPanel {...p}/>));expect(el.querySelector('img')?.getAttribute('onerror')).toBeNull();expect(el.querySelector('a')?.getAttribute('href')).toBeNull();expect(el.textContent).toContain('测试书');
 const copy=Array.from(el.querySelectorAll('button')).find(b=>b.textContent==='复制回答')!;await act(async()=>Simulate.click(copy));expect(el.querySelector('[role="alert"]')?.textContent).toBe('剪贴板不可用');expect(el.textContent).not.toContain('回答已复制');await act(async()=>root.unmount());el.remove();
});
it('keeps stop available beside the input during a long conversation',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),p=props();
 await act(async()=>root.render(<AiPanel {...p} busy messages={[{role:'user',content:'长问题'.repeat(1000)}]}/>));
 const stop=Array.from(el.querySelectorAll('button')).find(button=>button.getAttribute('aria-label')==='停止生成');expect(stop).toBeDefined();
 await act(async()=>Simulate.click(stop!));expect(p.onStop).toHaveBeenCalledTimes(1);expect(el.querySelector('textarea')).not.toBeNull();await act(async()=>root.unmount());el.remove();
});

it('sends exactly once by a real button click and keeps a busy composer from resending',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),p=props();
 await act(async()=>root.render(<AiPanel {...p}/>));
 const send=el.querySelector('button[aria-label="发送问题"]') as HTMLButtonElement;
 expect(send).not.toBeNull();await act(async()=>send.click());expect(p.onSend).toHaveBeenCalledTimes(1);expect(p.onSend).toHaveBeenCalledWith('尚未发送的草稿');
 await act(async()=>root.render(<AiPanel {...p} busy/>));await act(async()=>Simulate.submit(el.querySelector('form')!));expect(p.onSend).toHaveBeenCalledTimes(1);
 await act(async()=>root.unmount());el.remove();
});

it('requires confirmation before deleting one exchange or all book records',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),p=props();p.messages=[{role:'user',content:'问题'},{role:'assistant',content:'回答'}];p.hasAnswer=true;
 await act(async()=>root.render(<AiPanel {...p}/>));
 const button=(text:string)=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent===text)!;
 await act(async()=>Simulate.click(button('删除这条问答')));expect(p.onDelete).not.toHaveBeenCalled();expect(el.querySelector('[role="dialog"]')).not.toBeNull();
 await act(async()=>Simulate.click(button('取消')));expect(p.onDelete).not.toHaveBeenCalled();
 await act(async()=>Simulate.click(button('删除这条问答')));await act(async()=>Simulate.click(button('确认删除')));expect(p.onDelete).toHaveBeenCalledWith(1);
 await act(async()=>Simulate.click(button('清空本书问答记录')));expect(p.onClear).not.toHaveBeenCalled();await act(async()=>Simulate.click(button('确认删除')));expect(p.onClear).toHaveBeenCalledTimes(1);
 await act(async()=>root.unmount());el.remove();
});
