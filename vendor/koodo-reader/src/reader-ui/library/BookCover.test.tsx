import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {BookCover} from './BookInspector';
declare const jest:any, it:any, expect:any;
const mockCover=jest.fn();
jest.mock('../../utils/file/coverUtil',()=>({__esModule:true,default:{getCover:(book:any)=>mockCover(book)}}));
jest.mock('../../components/dialogs/readerBookActionMenu/component',()=>({__esModule:true,default:()=>null}));
jest.mock('@flowstack-ui/brick',()=>({Image:{Root:({src}:any)=><img alt="cover" src={src}/>,Content:()=>null,Fallback:()=>null}}));
it('shows an available cover immediately and does not reload it for an unchanged cover record', async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const host=document.createElement('div'), root=createRoot(host);
 const book:any={key:'cover-test',cover:'data:image/png;base64,AAAA',name:'A'};
 mockCover.mockResolvedValue(book.cover);
 try {
  act(()=>root.render(<BookCover book={book}/>));
  expect(host.querySelector('img')?.getAttribute('src')).toBe(book.cover);
  await act(async()=>{});
  mockCover.mockClear();
  await act(async()=>root.render(<BookCover book={{...book,name:'Updated'}}/>));
  expect(mockCover).not.toHaveBeenCalled();
  mockCover.mockResolvedValueOnce('data:image/png;base64,BBBB');
  await act(async()=>root.render(<BookCover book={{...book,cover:'data:image/png;base64,BBBB'}}/>));
  expect(host.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,BBBB');
 } finally {act(()=>root.unmount());}
});
