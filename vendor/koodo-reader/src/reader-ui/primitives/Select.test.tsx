import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Select} from './Controls';
declare const it:any,expect:any,jest:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
jest.mock('../theme/AppearanceProvider',()=>({useAppearance:()=>({mode:'dark'})}));
jest.mock('../overlays/OverlayProvider',()=>({useOverlayContainer:()=>null}));
jest.mock('@flowstack-ui/brick',()=>{
 const React=require('react'),Ctx=React.createContext('');const Pass=({children}:any)=><div>{children}</div>;
 return {Field:{Root:Pass,Label:Pass},Select:{Root:({value,children}:any)=><Ctx.Provider value={value}>{children}</Ctx.Provider>,Trigger:({children,...props}:any)=><button {...props}>{children}</button>,Value:({placeholder}:any)=>{const value=React.useContext(Ctx);return <span>{value||placeholder}</span>;},Portal:()=>null,Content:Pass,Item:Pass}};
});
it('shows the persisted empty option label instead of an empty default field',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);
 await act(async()=>root.render(<Select label="图书排版" value="" onChange={()=>{}} options={[{value:'',label:'默认'},{value:'kookit',label:'推荐排版'}]}/>));
 expect(el.querySelector('button')?.textContent).toBe('默认');
 await act(async()=>root.unmount());el.remove();
});
