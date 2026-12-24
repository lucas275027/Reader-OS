import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import SettingDialog from './component';
import {openReaderCenterServiceSettings} from '../../../utils/reader/readerCenterHostBridge';
declare const jest:any,it:any,expect:any;
jest.mock('../../../utils/reader/readerCenterHostBridge',()=>({openReaderCenterServiceSettings:require('@jest/globals').jest.fn()}));
it('redirects legacy settings commands to Obsidian without mounting a separate panel',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div'),root=createRoot(host),handleSetting=jest.fn();
 act(()=>root.render(<SettingDialog {...{handleSetting} as any}/>));
 expect(handleSetting).toHaveBeenCalledWith(false);expect(openReaderCenterServiceSettings).toHaveBeenCalledWith('general');expect(host.children.length).toBe(0);
 act(()=>root.unmount());
});
