import React from 'react';
import {createRoot} from 'react-dom/client';
import {act} from 'react-dom/test-utils';
import {NavigationWorkspace} from './NavigationWorkspace';
declare const jest:any, test:any, expect:any;
const committedTabs:string[]=[];
jest.mock('@flowstack-ui/brick',()=>({Tabs:{
 Root:({value,children}:any)=>{require('react').useLayoutEffect(()=>{committedTabs.push(value);});return <div>{children}</div>;},
 List:({children}:any)=><div>{children}</div>,Trigger:({children}:any)=><span>{children}</span>,Content:()=>null
}}));
jest.mock('../../containers/lists/contentList',()=>()=>null);
jest.mock('../../containers/lists/navList',()=>()=>null);
jest.mock('./NavigationSearch',()=>({NavigationSearch:()=>null}));
jest.mock('../library/BookInspector',()=>({BookCover:()=>null,BookProgress:()=>null}));
jest.mock('../primitives/Controls',()=>({Button:()=>null,Message:()=>null}));
jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{getAllMapConfig:()=>({})}}));
test('switches requested navigation tab in the first commit, without painting stale contents',()=>{
 const host=document.createElement('div'),root=createRoot(host);
 const props:any={currentBook:{key:'test',name:'test'},handleFetchBookmarks:()=>{}};
 act(()=>root.render(<NavigationWorkspace {...props} requestedTab="contents"/>));
 committedTabs.length=0;
 act(()=>root.render(<NavigationWorkspace {...props} requestedTab="notes"/>));
 expect(committedTabs.length).toBeGreaterThan(0);
 expect(committedTabs.every(tab=>tab==='notes')).toBe(true);
 act(()=>root.unmount());
});
