/** UI event adaptation only. Selection/range computation remains in the rendition. */
export function subscribeSelectionEvents(doc:Document,listener:(event:Event,selection:Selection)=>void,canHandle:()=>boolean=()=>true):()=>void {
 let lastPointerUp=-Infinity;
 const handle=(event:Event)=>{
  if(!canHandle())return;
  if(event.type==='keyup'){const key=event as KeyboardEvent;if(!['Shift','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key.key)&&!(key.key.toLowerCase()==='a'&&(key.metaKey||key.ctrlKey)))return}
  if(event.type==='pointerup')lastPointerUp=Date.now();
  if(event.type==='mouseup'&&Date.now()-lastPointerUp<80)return;
  const target=event.target as HTMLElement|null;
  if(target?.closest?.('input,textarea,[contenteditable="true"]'))return;
  const selection=doc.getSelection();
  if(selection&&selection.rangeCount>0&&!selection.isCollapsed)listener(event,selection);
 };
 for(const name of ['pointerup','mouseup','keyup'])doc.addEventListener(name,handle);
 return ()=>{for(const name of ['pointerup','mouseup','keyup'])doc.removeEventListener(name,handle)};
}
