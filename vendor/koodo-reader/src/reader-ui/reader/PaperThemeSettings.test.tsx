import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PaperThemeSettings } from './PaperThemeSettings';
declare const it:any,expect:any,jest:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
jest.mock('../settings/AppAppearanceControl',()=>({AppAppearanceControl:()=> <div>Light Dark</div>}));
it('offers only application Light/Dark without legacy paper palettes or custom color controls',async()=>{
 const el=document.createElement('div'),root=createRoot(el);
 await act(async()=>root.render(<PaperThemeSettings {...({section:'presets'} as any)}/>));
 expect(el.textContent).toContain('Light');expect(el.textContent).toContain('Dark');
 expect(el.textContent).not.toMatch(/羊皮|护眼|更多纸张|自定义|跟随 Reader/);
 await act(async()=>root.unmount());
});
