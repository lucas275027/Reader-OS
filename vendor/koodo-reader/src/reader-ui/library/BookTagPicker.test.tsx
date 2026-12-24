import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {BookTagPicker} from './BookTagPicker';
declare const it:any,expect:any,jest:any;
jest.mock('../primitives/Controls',()=>({Field:({label,children,error}:any)=><div>{label}{children}{error&&<p role="alert">{error}</p>}</div>,Input:require('react').forwardRef((p:any,r:any)=><input {...p} ref={r}/>),Button:({variant,tone,size,children,...p}:any)=><button {...p}>{children}</button>}));
jest.mock('@flowstack-ui/brick',()=>{const React=require('react'),C=React.createContext({value:[],change:()=>{}});return {ToggleGroup:{Root:({value,onValueChange,children}:any)=><C.Provider value={{value,change:onValueChange}}>{children}</C.Provider>,Item:({value,children,...p}:any)=>{const c=React.useContext(C);return <button {...p} aria-pressed={c.value.includes(value)} onClick={()=>c.change(c.value.includes(value)?c.value.filter((v:string)=>v!==value):[...c.value,value])}>{children}</button>}}};});
it('offers searchable existing tags, preserves typed tags and prevents duplicate choices',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.body.appendChild(document.createElement('div')),root=createRoot(host);
 function Probe(){const [value,setValue]=React.useState('手动标签');return <BookTagPicker value={value} onChange={setValue} suggestions={[{tag:'系统思考',count:3},{tag:'经济/制度',count:2}]}/>}
 try{
  act(()=>root.render(<Probe/>));const choice=host.querySelector('[aria-label="选择已有标签：系统思考"]')!;
  act(()=>Simulate.click(choice));expect((host.querySelector('[aria-label="跨领域标签"]') as HTMLInputElement).value).toBe('手动标签, 系统思考');
  expect(choice.getAttribute('aria-pressed')).toBe('true');
  act(()=>Simulate.click(choice));expect((host.querySelector('[aria-label="跨领域标签"]') as HTMLInputElement).value).toBe('手动标签');
  const query=host.querySelector('[aria-label="搜索已有标签"]') as HTMLInputElement;
  act(()=>{query.value='经济';Simulate.change(query)});expect(host.querySelector('[aria-label="选择已有标签：系统思考"]')).toBeNull();expect(host.querySelector('[aria-label="选择已有标签：经济/制度"]')).not.toBeNull();
 }finally{act(()=>root.unmount());host.remove();}
});
