import {trustedWeReadLink} from './WeReadLibraryService';
export const WEREAD_NATIVE_VIEW_TYPE='reader-os-weread-native-prototype';
type Book={bookId:string;title:string;author?:string;readerLink?:string;deepLink?:string};
type Preview={items:Array<{quote?:string;note?:string;chapter?:string}>};
export interface NativeContainerOptions {
 books:()=>Book[];
 navigate:(url:string)=>Promise<unknown>;
 preview:(bookId:string)=>Promise<Preview>;
 cover?:(bookId:string)=>Promise<{dataUrl:string|null}>;
 exit:()=>void;
}
/** Host UI only: leaves the official view's header/content and webview untouched. */
export class WeReadNativeContainer {
 private nav:HTMLElement|null=null;
 private panel:HTMLElement|null=null;
 private mode:'books'|'reading'|'notes'='books';
 private selected='';private disposed=false;private sequence=0;
 constructor(private readonly host:HTMLElement,private readonly options:NativeContainerOptions){}
 mount():void{
  this.disposed=false;this.host.classList.add('reader-os-native-weread');
  this.nav=this.host.ownerDocument.createElement('aside');this.nav.className='reader-os-native-nav';this.nav.setAttribute('aria-label','Reader OS 原生导航');
  this.element(this.nav,'strong','Reader OS');this.element(this.nav,'small','微信读书 · 实验原型');
  for(const [mode,label]of [['books','书架'],['reading','阅读'],['notes','笔记']] as const)this.button(this.nav,label,()=>this.show(mode)).dataset.mode=mode;
  this.button(this.nav,'退出原型',()=>{this.options.exit();}).className='reader-os-native-exit';
  this.panel=this.host.ownerDocument.createElement('section');this.panel.className='reader-os-native-panel';this.host.append(this.nav,this.panel);
  this.selected=this.options.books()[0]?.bookId??'';this.show('books');
 }
 setCurrentUrl(url:unknown):void{const found=this.options.books().find(book=>book.readerLink===url||book.deepLink===url);if(found)this.selected=found.bookId;}
 private show(mode:typeof this.mode):void{
  if(this.disposed||!this.panel)return;
  this.sequence++;this.mode=mode;this.host.dataset.nativeMode=mode;
  for(const button of this.nav?.querySelectorAll<HTMLButtonElement>('[data-mode]')??[])button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  this.panel.hidden=mode==='reading';if(mode==='reading')return;
  this.panel.replaceChildren();this.element(this.panel,'h1',mode==='books'?'微信读书书架':'个人笔记');
  this.element(this.panel,'p',mode==='books'?'选择图书开始阅读。切换导航不会重新创建网页。':'仅预览自己的划线与想法，不自动导入或写回。');
  if(mode==='books')this.renderBooks();else this.renderNotes();
 }
 private renderBooks():void{
  const grid=this.element(this.panel!,'div','');grid.className='reader-os-native-books';const books=this.options.books();
  if(!books.length)this.element(grid,'p','尚无书架缓存，请回到正式 Reader OS 同步书架。');
  for(const book of books){const article=this.element(grid,'article','');const button=this.button(article,book.title,()=>void this.open(book));const title=this.element(button,'span',book.title);button.textContent='';button.append(title);this.element(article,'p',book.author||'');
   if(this.options.cover){const seq=this.sequence;void this.options.cover(book.bookId).then(result=>{if(this.disposed||seq!==this.sequence||!result.dataUrl||!/^data:image\/(?:jpeg|png|webp|gif);base64,/.test(result.dataUrl))return;const image=this.host.ownerDocument.createElement('img');image.src=result.dataUrl;image.alt='';button.prepend(image);},()=>{});}
  }
 }
 private async open(book:Book):Promise<void>{
  const url=trustedWeReadLink(book.readerLink)||trustedWeReadLink(book.deepLink);
  if(!url){this.message('官方接口没有提供可用的官方网页链接，请在官方书架查找此书。');return;}
  const seq=++this.sequence;
  try{await this.options.navigate(url);if(this.disposed||seq!==this.sequence)return;this.selected=book.bookId;this.show('reading');}catch{if(!this.disposed)this.message('打开失败，请使用现有 Reader OS 阅读入口。');}
 }
 private renderNotes():void{
  const label=this.element(this.panel!,'label','来源图书');const select=this.host.ownerDocument.createElement('select');select.setAttribute('aria-label','笔记来源图书');
  for(const book of this.options.books()){const option=this.element(select,'option',book.title) as HTMLOptionElement;option.value=book.bookId;}select.value=this.selected;label.append(select);
  select.addEventListener('change',()=>{this.selected=select.value;this.show('notes');});
  const result=this.element(this.panel!,'div','');result.className='reader-os-native-note-results';
  const read=this.button(this.panel!,'读取本人笔记',async()=>{if(!this.selected||read.disabled)return;read.disabled=true;const seq=++this.sequence;result.replaceChildren();this.element(result,'p','读取中…');try{const preview=await this.options.preview(this.selected);if(this.disposed||seq!==this.sequence)return;result.replaceChildren();if(!preview.items.length)this.element(result,'p','暂无个人划线与想法。');for(const item of preview.items){const article=this.element(result,'article','');if(item.chapter)this.element(article,'small',item.chapter);if(item.quote)this.element(article,'blockquote',item.quote);if(item.note)this.element(article,'p',item.note);}}catch{if(!this.disposed&&seq===this.sequence){result.replaceChildren();this.element(result,'p','读取失败，请检查 API 连接后重试。');}}finally{read.disabled=false;}});read.disabled=!this.selected;
 }
 private message(text:string):void{this.show('books');if(this.panel)this.element(this.panel,'p',text).setAttribute('role','alert');}
 private element(parent:HTMLElement,tag:string,text:string):HTMLElement{const el=parent.ownerDocument.createElement(tag);el.textContent=text;parent.append(el);return el;}
 private button(parent:HTMLElement,text:string,action:()=>void):HTMLButtonElement{const b=this.element(parent,'button',text) as HTMLButtonElement;b.type='button';b.addEventListener('click',action);return b;}
 dispose():void{this.disposed=true;this.sequence++;this.nav?.remove();this.panel?.remove();this.nav=this.panel=null;this.host.classList.remove('reader-os-native-weread');delete this.host.dataset.nativeMode;}
}

export interface NativeOfficialView {
 containerEl:HTMLElement;
 getViewType():string;getDisplayText():string;
 onOpen():Promise<void>;
 setState(state:any,result:any):Promise<void>;
 register(dispose:()=>void):void;
}
export function composeNativeWeReadView<T extends NativeOfficialView>(view:T,options:Omit<NativeContainerOptions,'navigate'>):T {
 if(view.getViewType()!=='webviewer'||typeof view.onOpen!=='function'||typeof view.setState!=='function'||!view.containerEl)throw Error('当前官方 Web Viewer 不支持原型组合。');
 const originalOpen=view.onOpen.bind(view),originalState=view.setState.bind(view);
 const shell=new WeReadNativeContainer(view.containerEl,{...options,navigate:url=>view.setState({url,mode:'webview'},{})});
 view.getViewType=()=>WEREAD_NATIVE_VIEW_TYPE;view.getDisplayText=()=> 'Reader OS · 微信读书原型';
 view.onOpen=async()=>{await originalOpen();shell.mount();};
 view.setState=async(state,result)=>{const url=trustedWeReadLink(state?.url);if(!url)throw Error('原型只接受微信读书官方 HTTPS 网页。');await originalState({...state,url},result);shell.setCurrentUrl(url);};
 view.register(()=>shell.dispose());return view;
}
