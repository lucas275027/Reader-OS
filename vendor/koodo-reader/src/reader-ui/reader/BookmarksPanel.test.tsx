import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {BookmarksPanel} from './BookmarksPanel';
import DatabaseService from '../../utils/storage/databaseService';
declare const it:any,expect:any,jest:any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
jest.mock('../../utils/storage/databaseService',()=>({__esModule:true,default:{getRecordsByBookKey:require('@jest/globals').jest.fn(),getRecord:require('@jest/globals').jest.fn(),deleteRecord:require('@jest/globals').jest.fn(),saveRecord:require('@jest/globals').jest.fn()}}));
jest.mock('../../utils/reader/readerCenterAnnotationBridge',()=>({postAnnotationDelete:require('@jest/globals').jest.fn()}));
jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{}}));
jest.mock('../primitives/Controls',()=>({Button:({children,...props}:any)=><button {...props}>{children}</button>,Input:(props:any)=><input {...props}/>,Message:({children,error}:any)=><p role={error?'alert':'status'}>{children}</p>}));
jest.mock('../overlays/Dialog',()=>({Dialog:({label,children,footer}:any)=><section role="dialog" aria-label={label}>{children}{footer}</section>}));
it('filters own indexed bookmarks, retains failed deletion for retry, refreshes the header after success',async()=>{
 const record={key:'mark',bookKey:'a',label:'自己的书签',cfi:JSON.stringify({chapterHref:'one',percentage:0}),percentage:'0'};
 (DatabaseService.getRecord as any).mockResolvedValue(record);(DatabaseService.deleteRecord as any).mockRejectedValueOnce(new Error('存储不可用')).mockResolvedValue(undefined);
 const props:any={currentBook:{key:'a'},currentTab:'bookmarks',htmlBook:{key:'a',rendition:{getPosition:()=>({}),goToPosition:jest.fn()}},bookmarks:[record,{key:'foreign',bookKey:'b',label:'其他图书'}],handleFetchBookmarks:jest.fn(),handleJumpPosition:jest.fn()};
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);
 await act(async()=>root.render(<BookmarksPanel {...props}/>));expect(el.textContent).toContain('自己的书签');expect(el.textContent).not.toContain('其他图书');
 const button=(text:string)=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent===text)!;
 await act(async()=>Simulate.click(button('删除书签')));expect(DatabaseService.deleteRecord).not.toHaveBeenCalled();
 await act(async()=>Simulate.click(button('确认删除')));expect(el.querySelector('[role="dialog"]')?.textContent).toContain('存储不可用');expect(props.handleFetchBookmarks).not.toHaveBeenCalled();
 await act(async()=>Simulate.click(button('确认删除')));expect(props.handleFetchBookmarks).toHaveBeenCalledTimes(1);expect(el.querySelector('[role="dialog"]')).toBeNull();expect(el.textContent).toContain('本书暂无书签');
 await act(async()=>root.unmount());el.remove();
});

it('shows saved highlights even when the reader index is empty and reloads on sync', async () => {
 const store = DatabaseService.getRecordsByBookKey as any;
 store.mockResolvedValueOnce([{key:'mark',bookKey:'a',text:'已保存划线',notes:'我的笔记'}])
  .mockResolvedValueOnce([{key:'mark',bookKey:'a',text:'同步后的划线',notes:''}]);
 const el = document.createElement('div');
 document.body.append(el);
 const root = createRoot(el);
 const props: any = {currentBook:{key:'a'},currentTab:'highlights',notes:[],highlights:[],bookmarks:[]};
 await act(async () => root.render(<BookmarksPanel {...props}/>));
 expect(el.querySelector('blockquote')?.textContent).toBe('已保存划线');
 await act(async () => window.dispatchEvent(new CustomEvent('reader-center:annotations-updated',{detail:{bookKey:'a'}})));
 expect(el.querySelector('blockquote')?.textContent).toBe('同步后的划线');
 await act(async () => root.unmount());
 el.remove();
});
