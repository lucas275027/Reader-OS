// Exercise the pinned engine's public transaction without importing its browser parsers.
export {};
const fs=require('fs'),path=require('path'),ts=require('typescript');
declare const it:any,expect:any,jest:any;
function load(file:string,imports:(name:string)=>any=()=>({})){
 const exports:any={};const source=fs.readFileSync(path.resolve(process.cwd(),'../kookit/src',file),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018,esModuleInterop:true}}).outputText;
 new Function('require','exports',code)(imports,exports);return exports;
}
function engine(){
 const map=load('utils/bookPageMap.ts'),pages=load('utils/bookPaginator.ts'),layout:any={handleRenderChapter:jest.fn(async()=>{}),progressInfo:()=>({totalPage:4})};
 const host={clientWidth:800,clientHeight:500};const measure=document.implementation.createHTMLDocument('measure');
 const create=jest.fn(()=>({host,iframe:{contentDocument:measure},dispose:()=>{}}));
 const columns=jest.fn();
 const Renderer=load('renders/GeneralRender.ts',name=>name.includes('EventEmitter')?{__esModule:true,default:class{}}:name.includes('bookPageMap')?map:name.includes('bookPaginator')?{...pages,createPaginationMeasurementHost:create}:name.includes('layoutUtil')?{...layout,handleLayout:columns}:name.includes('navigationUtil')?layout:name.includes('/common')?{getBlockElement:()=>[{offsetLeft:0}]}:{__esModule:true,default:{}}).default;
 return {Renderer,map,create,columns,chapter:layout.handleRenderChapter};
}
it('does not record an intermediate chapter position for a compound page jump',async()=>{
 const {Renderer,map}=engine(),r:any=Object.create(Renderer.prototype);
 Object.assign(r,{readerMode:'double',chapterDocList:[{href:'one',label:'第一章'},{href:'two',label:'第二章'}],bookPageMap:map.createBookPageMap([4,4]),record:jest.fn(),trigger:jest.fn(),addPageAnimation:jest.fn(),getDocument:()=>({}),getIframe:()=>({})});
 await r.goToChapter(1,'two','第二章',false);expect(r.record).not.toHaveBeenCalled();
 await r.goToChapter(1,'two','第二章');expect(r.record).toHaveBeenCalledTimes(1);
 r.goToChapter=jest.fn(async()=>{});r.goToPage=jest.fn(async()=>{});
 await r.goToBookPage(8);expect(r.goToChapter).toHaveBeenCalledWith(1,'two','第二章',false);expect(r.goToPage).toHaveBeenCalledWith(4);
});
it('initializes measurement columns using the live double-page width',async()=>{
 const {Renderer,create,columns}=engine(),r:any=Object.create(Renderer.prototype);
 Object.assign(r,{readerMode:'double',element:{clientWidth:800,clientHeight:500,ownerDocument:document},logicalPaginationWidth:1200,chapterDocList:[{href:'one',label:'第一章'}],getDocument:()=>document.implementation.createHTMLDocument('live')});
 const result=await r.measureBookChapterPages(new AbortController().signal);
 expect(create.mock.calls[0].slice(1)).toEqual([800,500]);expect(columns).toHaveBeenCalledTimes(1);expect(columns.mock.calls[0][1]).toBe('double');expect(result.chapterPages).toEqual([4]);
});

it('preserves the visible chapter during loading and supports a deferred saved position', async () => {
 const doc=document.implementation.createHTMLDocument('reader');
 doc.body.innerHTML='<p>Previous chapter</p>';
 const previous=doc.body.firstElementChild;
 const host=document.createElement('div'),iframe={height:'640px'},position={};
 let finish:(html:string)=>void=()=>{};
 const loadChapter=jest.fn(()=>new Promise(resolve=>{finish=resolve;}));
 const scroll=jest.fn(),originalScroll=HTMLElement.prototype.scrollIntoView;
 HTMLElement.prototype.scrollIntoView=scroll;
 try {
  const {handleRenderChapter}=load('utils/navigationUtil.ts',name=>{
   if(name.includes('layoutUtil'))return {handleIframeHeight:jest.fn(async()=>{}),handleOneChapterDoc:loadChapter,isVerticalLayout:()=>false,convertStyleNum:(value:unknown)=>Number(value)||0};
   if(name.includes('/common'))return {getViewportSize:()=>null,getStylePxNumber:()=>0,mergeStyleStrings:()=>''};
   return {};
  });
  const chapters=[{label:'First',href:'one.xhtml',text:{size:1}},{label:'Second',href:'two.xhtml',text:{size:1}}];
  const render=(href:string)=>handleRenderChapter(1,'Second',href,chapters,host,'scroll','EPUB',position,doc,iframe,href);
  const opening=render('two.xhtml#first.part');
  expect(doc.body.firstElementChild).toBe(previous);
  expect(iframe.height).toBe('640px');
  expect(scroll).not.toHaveBeenCalled();
  finish('<p id="first.part">First part</p><p id="second:part">Second part</p>');
  await opening;
  const first=doc.getElementById('first.part');
  expect(scroll.mock.instances).toEqual([first]);
  await render('two.xhtml#second%3Apart');
  expect(doc.getElementById('first.part')).toBe(first);
  expect(loadChapter).toHaveBeenCalledTimes(1);
  expect(scroll.mock.instances).toEqual([first,doc.getElementById('second:part')]);
  await handleRenderChapter(1,'Second','two.xhtml',chapters,host,'scroll','EPUB',position,doc,iframe,false);
  expect(loadChapter).toHaveBeenCalledTimes(1);
  expect(doc.getElementById('first.part')).toBe(first);
  expect(scroll).toHaveBeenCalledTimes(2);
 } finally {
  HTMLElement.prototype.scrollIntoView=originalScroll;
 }
});


it('scrolls to the saved quote once after loading its chapter', async () => {
 const chapter = jest.fn(async () => {});
 const scroll = jest.fn(async () => true);
 const Renderer = load('renders/GeneralRender.ts', name => {
  if (name.includes('EventEmitter')) return {__esModule: true, default: class {}};
  if (name.includes('navigationUtil')) return {handleRenderChapter: chapter, handleScrollPosition: scroll};
  if (name.includes('rangy-core')) return {init: jest.fn()};
  return {};
 }).default;
 const rendition = Object.create(Renderer.prototype);
 const doc = document.implementation.createHTMLDocument('chapter');
 Object.assign(rendition, {
  format: 'EPUB', readerMode: 'double', getDocument: () => doc,
  getIframe: () => ({}), chapterDocList: [], element: document.createElement('div'),
  record: jest.fn(), trigger: jest.fn(), addPageAnimation: jest.fn(),
 });
 await rendition.goToPosition(JSON.stringify({
  chapterDocIndex: 1, chapterHref: 'two.xhtml', text: 'Excerpt', count: 'ignore',
 }));
 expect(chapter.mock.calls).toHaveLength(1);
 expect(chapter.mock.calls[0][10]).toBe(false);
 expect(scroll.mock.calls).toEqual([[rendition.element, 'double', 'Excerpt', 'ignore', 'two.xhtml', undefined, doc]]);
 expect(rendition.record).toHaveBeenCalledTimes(1);
});


it('shows live spreads without reloading the current chapter and positions a new chapter before rendering', async () => {
 const {Renderer,map,chapter}=engine();
 const rendition:any=Object.create(Renderer.prototype);
 const matchingLocation={chapterDocIndex:0};
 const order:string[]=[];
 Object.assign(rendition,{
  readerMode:'double', bookPageMap:map.createBookPageMap([4,4]),
  tempLocation:matchingLocation, chapterDocList:[{href:'one',label:'第一章'},{href:'two',label:'第二章'}],
  getDocument:()=>({}), getIframe:()=>({}), positionPage:(page:number)=>{order.push(`page ${page}`);},
  record:jest.fn(), trigger:(name:string)=>order.push(name),
 });
 expect(await rendition.previewBookPage(3,()=>true)).toBe(true);
 expect(order).toEqual(['page 3']);
 expect(rendition.record).not.toHaveBeenCalled();
 expect(chapter).not.toHaveBeenCalled();
 chapter.mockResolvedValueOnce(false);
 expect(await rendition.previewBookPage(7,()=>true)).toBe(false);
 expect(order).toEqual(['page 3']);
 chapter.mockResolvedValueOnce(true);
 expect(await rendition.previewBookPage(7,()=>true)).toBe(true);
 expect(chapter.mock.calls[1][10]).toBe(false);
 expect(order).toEqual(['page 3','page 3','rendered']);
});
