import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {PersistentTaskContent} from './PersistentTaskContent';
declare const it:any,expect:any,jest:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
it('keeps one service mounted while moving between a closed parking slot and a panel',async()=>{
 const mounted=jest.fn(),stopped=jest.fn();
 function Service(){React.useEffect(()=>{mounted();return stopped;},[]);return <input aria-label="service draft" defaultValue="kept"/>;}
 const rootNode=document.createElement('div'),slot=document.createElement('div');document.body.append(rootNode,slot);const root=createRoot(rootNode);
 await act(async()=>root.render(<PersistentTaskContent target={null}><Service/></PersistentTaskContent>));
 await act(async()=>root.render(<PersistentTaskContent target={slot}><Service/></PersistentTaskContent>));
 const input=slot.querySelector('input')!;input.value='same session';
 await act(async()=>root.render(<PersistentTaskContent target={null}><Service/></PersistentTaskContent>));
 expect(slot.querySelector('input')).toBeNull();expect(stopped).not.toHaveBeenCalled();
 await act(async()=>root.render(<PersistentTaskContent target={slot}><Service/></PersistentTaskContent>));
 expect(slot.querySelector('input')).toBe(input);expect(input.value).toBe('same session');expect(mounted).toHaveBeenCalledTimes(1);
 await act(async()=>root.unmount());expect(stopped).toHaveBeenCalledTimes(1);rootNode.remove();slot.remove();
});
