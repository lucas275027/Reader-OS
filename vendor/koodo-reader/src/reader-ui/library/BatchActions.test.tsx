import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {BatchActions} from './BatchActions';
declare const it:any,expect:any,jest:any;
const mockRecords:any={a:{key:'a',name:'Book A',tags:['原有']},b:{key:'b',name:'Book B',tags:[]}},mockPublish=jest.fn();
jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{}}));
jest.mock('../../utils/storage/databaseService',()=>({__esModule:true,default:{getRecord:async(k:string)=>mockRecords[k],updateRecord:async(b:any)=>{mockRecords[b.key]=b},getRecordsByKeys:async()=>Object.values(mockRecords)}}));
jest.mock('../../utils/file/bookUtil',()=>({__esModule:true,default:{}}));
jest.mock('../../utils/common',()=>({preCacheAllBooks:async()=>{}}));
jest.mock('../../utils/file/export',()=>({}));
jest.mock('../../utils/reader/bookMetadataVaultBridge',()=>({publishBookMetadata:(b:any)=>mockPublish(b)}));
jest.mock('../../utils/reader/bookMetadataSync',()=>({withMetadataLock:async(job:any)=>job()}));
jest.mock('./BookExportPanel',()=>({BookExportPanel:()=>null}));
jest.mock('./BookTagPicker',()=>({BookTagPicker:({value,onChange,disabled}:any)=><input aria-label="分类标签" disabled={disabled} value={value} onChange={e=>onChange(e.currentTarget.value)}/>}));
jest.mock('../overlays/Menu',()=>({Menu:({trigger}:any)=>trigger}));
jest.mock('../overlays/Dialog',()=>({Dialog:({open,label,children,footer}:any)=>open?<section aria-label={label}>{children}{footer}</section>:null}));
jest.mock('../primitives/Controls',()=>({Button:require('react').forwardRef(({variant,tone,size,...p}:any,r:any)=><button {...p} ref={r}/>),Message:({children,error}:any)=><p role={error?'alert':'status'}>{children}</p>}));
it('adds tags to selected books, reports partial failure, and retries only unfinished books',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.body.appendChild(document.createElement('div')),root=createRoot(host);
 mockRecords.a={key:'a',name:'Book A',tags:['原有']};mockRecords.b={key:'b',name:'Book B',tags:[]};let fail=true;
 mockPublish.mockReset();mockPublish.mockImplementation(async(b:any)=>{if(b.key==='b'&&fail)throw Error('offline');return b});
 const props:any={books:Object.values(mockRecords),visibleBooks:Object.values(mockRecords),selectedBooks:['a','b'],searchResults:[],isSearch:false,handleSelectBook:jest.fn(),handleSelectedBooks:jest.fn(),handleAddDialog:jest.fn(),handleDeleteDialog:jest.fn(),t:(v:string)=>v};
 const click=(text:string)=>act(async()=>Simulate.click(Array.from(host.querySelectorAll('button')).find(b=>b.textContent===text)!));
 try{
  await act(async()=>root.render(<BatchActions {...props}/>));await click('添加标签');
  const input=host.querySelector('input')!;act(()=>{input.value='系统思考';Simulate.change(input)});await click('添加到所选 2 本');
  expect(mockRecords.a.tags).toEqual(['原有','系统思考']);expect(host.textContent).toContain('失败 1 本');expect(host.textContent).toContain('Book B');expect(host.textContent).toContain('offline');
  fail=false;await click('重试未完成 · 1');expect(mockRecords.b.tags).toEqual(['系统思考']);expect(mockPublish.mock.calls.filter((v:any)=>v[0].key==='a')).toHaveLength(1);expect(host.textContent).toContain('失败 0 本');
 }finally{act(()=>root.unmount());host.remove();}
});
