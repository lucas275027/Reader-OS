import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {OpdsImportPanel} from './OpdsImportPanel';
declare const it:any,expect:any,jest:any;
jest.mock('../overlays/Dialog',()=>({Dialog:({children,footer}:any)=><section>{children}{footer}</section>}));
jest.mock('../primitives/Controls',()=>({Input:(props:any)=><input {...props}/>,Field:({label,children}:any)=><label>{label}{children}</label>,Button:({tone,variant,...props}:any)=><button {...props}/>,Message:({children}:any)=><p>{children}</p>}));
it('preserves catalog fields after a failed connection test and leaves retry available',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div'),root=createRoot(host),close=jest.fn(),test=jest.fn(async()=>{throw Error('connection refused');});document.body.append(host);
 const state:any={view:'catalog',isAddingCatalog:true,newCatalogTitle:'My catalog',newCatalogUrl:'https://example.test/opds',newCatalogUsername:'sample',newCatalogPassword:'sample-only',isTesting:false,isLoading:false,error:''};
 act(()=>root.render(<OpdsImportPanel state={state} catalogs={[]} patch={()=>{}} onClose={close} onBack={()=>{}} onOpen={()=>{}} onEntry={()=>{}} onSearch={()=>{}} onAdd={()=>{}} onTest={test} onRemove={()=>{}} links={[]} onDownload={()=>{}} renderCover={()=>null}/>));
 const button=()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='测试连接')!;
 await act(async()=>Simulate.click(button()));expect(host.textContent).toContain('connection refused');expect(button().disabled).toBe(false);expect([...host.querySelectorAll('input')].map(i=>i.value)).toEqual(['My catalog','https://example.test/opds','sample','sample-only']);expect(close).not.toHaveBeenCalled();
 act(()=>root.unmount());host.remove();
});
