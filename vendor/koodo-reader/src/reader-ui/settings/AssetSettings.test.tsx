import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {AssetList} from './AssetSettings';
declare const it:any,expect:any,jest:any;
jest.mock('@flowstack-ui/brick',()=>({FileUpload:{}}));
jest.mock('../overlays/Dialog',()=>({Dialog:({open,children,footer}:any)=>open?<section>{children}{footer}</section>:null}));
jest.mock('../primitives/Controls',()=>({Button:({tone,variant,...props}:any)=><button {...props}/>,Message:({children}:any)=><p>{children}</p>,Field:({children}:any)=><label>{children}</label>}));
it('keeps a failed resource deletion reviewable and retries the same resource',async()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const host=document.createElement('div'),root=createRoot(host),remove=jest.fn().mockRejectedValueOnce(Error('disk denied')).mockResolvedValueOnce(undefined);document.body.append(host);act(()=>root.render(<AssetList items={[{id:'one',name:'One',description:'Font'},{id:'two',name:'Two',description:'Font'}]} loading={false} onRemove={remove}/>));const click=async(text:string)=>act(async()=>Simulate.click([...host.querySelectorAll('button')].find(b=>b.textContent===text)!));await click('删除');await click('删除资源');expect(host.textContent).toContain('disk denied');expect(remove).toHaveBeenLastCalledWith('one');await click('删除资源');expect(remove).toHaveBeenCalledTimes(2);expect(remove).toHaveBeenLastCalledWith('one');expect(host.textContent).not.toContain('删除资源');act(()=>root.unmount());host.remove();});
