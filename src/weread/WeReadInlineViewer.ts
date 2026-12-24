import {trustedWeReadLink} from './WeReadLibraryService';
export interface WeReadInlineLayout {left:number;top:number;width:number;height:number;viewportWidth:number;viewportHeight:number;}
export interface InlineOfficialView {containerEl:HTMLElement;onOpen():Promise<void>;onClose?():Promise<void>;setState(state:unknown,result:unknown):Promise<void>;onResize?():void;}
export interface InlineViewerOptions {create:()=>InlineOfficialView;mount:(view:InlineOfficialView)=>void;release:(view:InlineOfficialView)=>void;resolve:(id:string)=>{url:string;title:string};notes:(id:string)=>void;browser:(id:string)=>void;}
export class WeReadInlineViewer {
 private child:InlineOfficialView|null=null;private layout:WeReadInlineLayout|null=null;private current='';private currentUrl='';private title:HTMLElement|null=null;private disposed=false;private initialization:Promise<void>|null=null;private generation=0;
 constructor(private readonly host:HTMLElement,private readonly frame:()=>HTMLIFrameElement|null,private readonly options:InlineViewerOptions){}
 setLayout(layout:WeReadInlineLayout|null):void{this.layout=layout;if(this.child)this.position();}
 private position():void{const frame=this.frame(),b=this.layout,child=this.child;if(!frame||!b||!child)return;const f=frame.getBoundingClientRect(),h=this.host.getBoundingClientRect();const x=f.width/b.viewportWidth,y=f.height/b.viewportHeight;Object.assign(child.containerEl.style,{left:`${f.left-h.left+b.left*x}px`,top:`${f.top-h.top+b.top*y}px`,width:`${b.width*x}px`,height:`${b.height*y}px`});child.onResize?.();}
 async open(id:string):Promise<void>{
  if(this.disposed)throw Error('阅读页面已关闭。');if(!this.layout)throw Error('书架布局尚未就绪。');const target=this.options.resolve(id),url=trustedWeReadLink(target.url);if(!url)throw Error('没有可用的官方网页链接。');const generation=this.generation;
  if(!this.child){const child=this.options.create();this.child=child;child.containerEl.classList.add('reader-os-inline-webview');child.containerEl.dataset.inlineOpen='false';
   const bar=this.host.ownerDocument.createElement('div');bar.className='reader-os-inline-toolbar';const button=(label:string,action:()=>void)=>{const b=this.host.ownerDocument.createElement('button');b.textContent=label;b.type='button';b.addEventListener('click',action);bar.append(b);};
   button('返回书架',()=>this.hide());this.title=this.host.ownerDocument.createElement('strong');bar.append(this.title);button('笔记',()=>{this.hide();this.options.notes(this.current);});button('在浏览器打开',()=>this.options.browser(this.current));child.containerEl.prepend(bar);
   this.host.append(child.containerEl);this.options.mount(child);this.initialization=child.onOpen();
  }
  await this.initialization;if(this.disposed||generation!==this.generation)return;
  if(this.currentUrl!==url){await this.child!.setState({url,mode:'webview'},{});if(this.disposed||generation!==this.generation)return;this.currentUrl=url;}
  this.current=id;if(this.title)this.title.textContent=target.title;this.position();this.child!.containerEl.dataset.inlineOpen='true';
 }
 hide():void{this.generation++;if(this.child)this.child.containerEl.dataset.inlineOpen='false';}
 async dispose():Promise<void>{this.disposed=true;this.generation++;const child=this.child;this.child=null;if(!child)return;try{await this.initialization?.catch(()=>{});await child.onClose?.();}finally{this.options.release(child);child.containerEl.remove();}}
}
