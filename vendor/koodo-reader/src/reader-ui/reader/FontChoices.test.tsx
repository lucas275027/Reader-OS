import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {FontChoices} from './FontChoices';
declare const jest:any,it:any,expect:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
jest.mock('@flowstack-ui/brick',()=>({ToggleGroup:{Root:({children}:any)=><div>{children}</div>,Item:({children,value,...p}:any)=><button {...p}>{children}</button>}}));
jest.mock('../primitives/Controls',()=>({Input:(p:any)=><input {...p}/>,Button:({children,...p}:any)=><button {...p}>{children}</button>}));
it('lists only available fonts, keeps the chosen value and offers font management',async()=>{
 const el=document.createElement('div'),root=createRoot(el),manage=jest.fn();
 await act(async()=>root.render(<FontChoices value="real-font" options={[{value:'Built-in font',label:'系统字体'},{value:'real-font',label:'已安装字体'}]} onChange={()=>{}} onManage={manage}/>));
 expect(el.textContent).toContain('已安装字体');expect(el.textContent).not.toContain('仓耳');
 await act(async()=>el.querySelector('button[aria-label="导入或管理字体"]')!.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 expect(manage).toHaveBeenCalledTimes(1);await act(async()=>root.unmount());
});
it('persists favorites and filters them without changing the selected reading font',async()=>{
 localStorage.clear();const el=document.createElement('div'),root=createRoot(el),change=jest.fn();
 const props={value:'a',options:[{value:'a',label:'字体A'},{value:'b',label:'字体B'}],onChange:change,onManage:()=>{}};
 await act(async()=>root.render(<FontChoices {...props}/>));
 await act(async()=>el.querySelector('button[aria-label="收藏字体：字体B"]')!.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 expect(change).not.toHaveBeenCalled();
 await act(async()=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent==='常用字体')!.click());
 expect(el.querySelector('[aria-label="正文字体"]')!.textContent).toContain('字体B');
 expect(el.querySelector('[aria-label="正文字体"]')!.textContent).not.toContain('字体A');
 await act(async()=>root.unmount());const next=createRoot(el);
 await act(async()=>next.render(<FontChoices {...props}/>));
 expect(el.querySelector('button[aria-label="取消收藏：字体B"]')).not.toBeNull();
 await act(async()=>next.unmount());localStorage.clear();
});
