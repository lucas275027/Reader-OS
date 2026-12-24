import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {ReadingFooter} from './ReadingFooter';
declare const jest:any,it:any,expect:any;
let mockSlider:any;
jest.mock('@flowstack-ui/brick',()=>({Slider:{Root:(p:any)=>{mockSlider=p;return <div>{p.children}</div>;},Track:({children}:any)=><div>{children}</div>,Range:()=>null,Thumb:()=>null}}));
jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{getAllListConfig:()=>[],setObjectConfig:()=>{}}}));
jest.mock('../primitives/Controls',()=>({Button:({children,variant,size,...p}:any)=><button {...p}>{children}</button>}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
function fixture(key='book'){
 const handlers:Record<string,Function[]>={};const doc=new DOMParser().parseFromString('<p>正文</p>','text/html');const rendition={callbacks:{base:handlers},on:(name:string,fn:Function)=>{(handlers[name]??=[]).push(fn);},getChapterDoc:()=>[{label:'第一章',text:'<p>测试</p>'},{label:'第二章',text:'<p>正文</p>'}],getDocument:()=>doc,getPosition:()=>({chapterDocIndex:'0',percentage:.2}),getBookProgress:async()=>({isReady:true,currentPage:2,totalPage:10}),bookPageMap:{chapterPages:[4,6],chapterOffsets:[0,4],totalPage:10},goToBookPage:jest.fn(async()=>{}),goToPercentage:jest.fn(async()=>{})};
 return {rendition,props:{currentBook:{key,format:'EPUB'} as any,htmlBook:{key,rendition,flattenChapters:[{},{}]} as any,percentage:.2,readerMode:'single',handleFetchPercentage:jest.fn(),blocked:false,onProgress:()=>{}}};
}
it('previews a target chapter without navigation; commits exactly once on release',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host),f=fixture();
 try{
  await act(async()=>root.render(<ReadingFooter {...f.props}/>));
  expect(host.textContent).toContain('2 / 10 页');expect(host.textContent).toContain('本章还剩 2 页');
  await act(async()=>mockSlider.onValueChange([7]));
  expect(host.textContent).toContain('第二章');expect(f.rendition.goToBookPage).not.toHaveBeenCalled();
  await act(async()=>mockSlider.onValueCommit([7]));expect(f.rendition.goToBookPage).toHaveBeenCalledTimes(1);expect(f.rendition.goToBookPage).toHaveBeenCalledWith(7);
 }finally{await act(async()=>root.unmount());host.remove();}
});
it('hides after inactivity, wakes on input, and detaches only its own engine listeners',async()=>{
 jest.useFakeTimers();const host=document.createElement('div');document.body.append(host);const root=createRoot(host),f=fixture();const other=()=>{};f.rendition.on('page-changed',other);
 try{
  await act(async()=>root.render(<ReadingFooter {...f.props}/>));
  act(()=>jest.advanceTimersByTime(2100));expect(host.firstElementChild?.getAttribute('data-active')).toBe('false');
  act(()=>window.dispatchEvent(new Event('wheel')));expect(host.firstElementChild?.getAttribute('data-active')).toBe('true');
  await act(async()=>root.unmount());expect(f.rendition.callbacks.base['page-changed']).toEqual([other]);expect(jest.getTimerCount()).toBe(0);
 }finally{host.remove();jest.useRealTimers();}
});
it('ignores a late pagination result from the previous book',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host),a=fixture('a'),b=fixture('b');let finish:(value:any)=>void=()=>{};
 a.rendition.getBookProgress=()=>new Promise(resolve=>{finish=resolve;});
 try{
  await act(async()=>root.render(<ReadingFooter {...a.props}/>));await act(async()=>root.render(<ReadingFooter {...b.props}/>));
  await act(async()=>finish({isReady:true,currentPage:99,totalPage:100}));expect(host.textContent).toContain('2 / 10 页');expect(host.textContent).not.toContain('99 / 100');
 }finally{await act(async()=>root.unmount());host.remove();}
});

it('renders safely before the initial book and rendition are published',async()=>{
 const host=document.createElement('div'),root=createRoot(host),f=fixture();
 try{await act(async()=>root.render(<ReadingFooter {...f.props} currentBook={{} as any} htmlBook={null as any}/>));expect(host.textContent).toContain('页码计算中');}finally{await act(async()=>root.unmount());}
});
it('cancels a percentage drag if pagination becomes ready before release',async()=>{
 const host=document.createElement('div'),root=createRoot(host),f=fixture();let ready=false;
 f.rendition.getBookProgress=async()=>({isReady:ready,currentPage:1,totalPage:10});
 try{
  await act(async()=>root.render(<ReadingFooter {...f.props}/>));act(()=>mockSlider.onValueChange([60]));
  ready=true;await act(async()=>f.rendition.callbacks.base['book-pagination-changed'][0]());
  await act(async()=>mockSlider.onValueCommit([60]));
  expect(f.rendition.goToBookPage).not.toHaveBeenCalled();expect(f.rendition.goToPercentage).not.toHaveBeenCalled();expect(host.textContent).toContain('版面已更新');
 }finally{await act(async()=>root.unmount());}
});
it('a late jump rejection cannot change a replacement rendition of the same book',async()=>{
 const host=document.createElement('div'),root=createRoot(host),a=fixture(),b=fixture();let reject:(error:Error)=>void=()=>{};
 a.rendition.goToBookPage=()=>new Promise((_,fail)=>{reject=fail;});
 try{
  await act(async()=>root.render(<ReadingFooter {...a.props}/>));act(()=>mockSlider.onValueChange([3]));act(()=>mockSlider.onValueCommit([3]));
  await act(async()=>root.render(<ReadingFooter {...b.props}/>));expect(mockSlider.readOnly).toBe(false);
  await act(async()=>reject(new Error('stale error')));expect(host.textContent).not.toContain('stale error');
  await act(async()=>mockSlider.onValueCommit([4]));expect(b.rendition.goToBookPage).toHaveBeenCalledWith(4);
 }finally{await act(async()=>root.unmount());}
});

it('does not start pagination against an empty initial iframe',async()=>{
 const host=document.createElement('div'),root=createRoot(host),f=fixture();f.rendition.getDocument().body.textContent='';const read=jest.fn(f.rendition.getBookProgress);f.rendition.getBookProgress=read;
 try{await act(async()=>root.render(<ReadingFooter {...f.props}/>));expect(read).not.toHaveBeenCalled();
  f.rendition.getDocument().body.textContent='正文已排版';await act(async()=>f.rendition.callbacks.base.rendered[0]());expect(read).toHaveBeenCalledTimes(1);
 }finally{await act(async()=>root.unmount());}
});
it('wakes for activity inside a nested PDF page document and removes that subscription',async()=>{
 jest.useFakeTimers();const outer=document.createElement('iframe');document.body.append(outer);const doc=outer.contentDocument!;doc.body.innerHTML='<p>PDF</p><iframe></iframe>';const nested=doc.querySelector('iframe')!.contentDocument!;
 const host=document.createElement('div'),root=createRoot(host),f=fixture();f.rendition.getDocument=()=>doc;
 try{
  await act(async()=>root.render(<ReadingFooter {...f.props}/>));act(()=>jest.advanceTimersByTime(2100));expect(host.firstElementChild?.getAttribute('data-active')).toBe('false');
  act(()=>nested.dispatchEvent(new Event('keydown')));expect(host.firstElementChild?.getAttribute('data-active')).toBe('true');
  await act(async()=>root.unmount());expect(jest.getTimerCount()).toBe(0);
 }finally{outer.remove();jest.useRealTimers();}
});

it('tracks the current page with the edge indicator in paged EPUB only',async()=>{
 const host=document.createElement('div'),root=createRoot(host),f=fixture();
 try {
  await act(async()=>root.render(<ReadingFooter {...f.props}/>));
  const indicator=host.querySelector<HTMLElement>('[aria-hidden="true"]')!;
  expect(Number(indicator.style.getPropertyValue('--reader-page-position'))).toBeCloseTo(1/9);
  f.rendition.getBookProgress=async()=>({isReady:true,currentPage:8,totalPage:10});
  await act(async()=>f.rendition.callbacks.base['page-changed'][0]());
  expect(Number(indicator.style.getPropertyValue('--reader-page-position'))).toBeCloseTo(7/9);
  await act(async()=>root.render(<ReadingFooter {...f.props} readerMode="scroll"/>));
  expect(host.contains(indicator)).toBe(false);
 } finally {await act(async()=>root.unmount());}
});

it('follows the newest drag target and saves the final spread once',async()=>{
 jest.useFakeTimers();
 const host=document.createElement('div'),root=createRoot(host),f=fixture();
 let finish:(painted:boolean)=>void=()=>{};
 let allowed:()=>boolean=()=>false;
 const preview=jest.fn().mockImplementationOnce((_page,guard)=>{
  allowed=guard;
  return new Promise(resolve=>{finish=resolve;});
 }).mockResolvedValue(true);
 const save=jest.fn();
 Object.assign(f.rendition,{previewBookPage:preview,finishBookPagePreview:save});
 try {
  await act(async()=>root.render(<ReadingFooter {...f.props} readerMode="double"/>));
  const edge=host.querySelector<HTMLInputElement>('input[type="range"]')!;
  const setValue=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!;
  const move=(page:number)=>{
   setValue.call(edge,String(page));
   edge.dispatchEvent(new Event('input',{bubbles:true}));
  };
  expect(edge.getAttribute('aria-orientation')).toBe('vertical');
  await act(async()=>move(4));
  await act(async()=>jest.advanceTimersByTime(20));
  expect(preview.mock.calls.map((call:any[])=>call[0])).toEqual([4]);
  await act(async()=>move(6));
  await act(async()=>move(8));
  expect(allowed()).toBe(false);
  await act(async()=>finish(false));
  await act(async()=>jest.advanceTimersByTime(20));
  expect(preview.mock.calls.map((call:any[])=>call[0])).toEqual([4,8]);
  expect(save).not.toHaveBeenCalled();
  await act(async()=>edge.dispatchEvent(new Event('change',{bubbles:true})));
  await act(async()=>jest.advanceTimersByTime(20));
  expect(preview).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenCalledTimes(1);
 } finally {
  await act(async()=>root.unmount());
  jest.useRealTimers();
 }
});
