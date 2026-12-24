/** Temporary host-only focus styling; never changes saved workspace layout or web content. */
export class WeReadReadingFocus {
 private root:HTMLElement|null=null;
 private pane:HTMLElement|null=null;
 private toolbar:HTMLElement|null=null;
 private onRestore:(()=>void)|null=null;
 get active():boolean{return !!this.pane;}
 enter(anchor:HTMLElement,pane:HTMLElement,onBack:()=>void,onRestore?:()=>void):void{
  this.restore();
  const root=pane.parentElement;
  if(!root||anchor.parentElement!==root)return;
  this.root=root;this.pane=pane;this.onRestore=onRestore??null;
  root.classList.add('reader-os-weread-focus-root');pane.classList.add('reader-os-weread-focus-pane');
  const toolbar=pane.ownerDocument.createElement('div');toolbar.className='reader-os-weread-focus-toolbar';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','阅读空间');
  const button=(label:string,action:()=>void)=>{const el=pane.ownerDocument.createElement('button');el.type='button';el.textContent=label;el.addEventListener('click',action);toolbar.append(el);};
  button('返回书架',()=>{this.restore();onBack();});button('恢复分屏',()=>this.restore());pane.append(toolbar);this.toolbar=toolbar;this.resize();
 }
 reconcile():void{if(this.pane&&(!this.pane.isConnected||this.pane.parentElement!==this.root))this.restore();}
 restore():void{const notify=this.onRestore;this.onRestore=null;this.toolbar?.remove();this.pane?.classList.remove('reader-os-weread-focus-pane');this.root?.classList.remove('reader-os-weread-focus-root');this.resize();this.root=null;this.pane=null;this.toolbar=null;notify?.();}
 dispose():void{this.onRestore=null;this.restore();}
 private resize():void{const win=this.root?.ownerDocument.defaultView;if(win)win.dispatchEvent(new win.Event('resize'));}
}
