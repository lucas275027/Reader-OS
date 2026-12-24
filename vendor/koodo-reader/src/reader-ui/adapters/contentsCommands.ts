/** Chapter identities belong to the UI; all navigation stays in the existing rendition. */
export interface ContentsNode {
 id:string; label:string; href:string; index:number; ancestors:string[]; children:ContentsNode[];
}
export function buildContentsTree(items:any[]):ContentsNode[] {
 const walk=(entries:any[],path:unknown[],ancestors:string[]):ContentsNode[] => (entries || []).map((item,occurrence)=>{
  const nextPath=[...path,[item.index,item.href,occurrence]],id=JSON.stringify(nextPath);
  return {id,label:String(item.label || '未命名章节'),href:item.href,index:item.index,ancestors,children:walk(item.subitems,nextPath,[...ancestors,id])};
 });
 return walk(items,[],[]);
}
export function flattenContents(nodes:ContentsNode[]):ContentsNode[] {
 return nodes.flatMap(node=>[node,...flattenContents(node.children)]);
}
export function currentContentsNode(nodes:ContentsNode[],position:any):ContentsNode|undefined {
 const flat=flattenContents(nodes),href=position?.chapterHref;
 if(href) {
  const exact=flat.find(n=>n.href===href);
  if(exact) return exact;
  // A fragment is an intentional destination, never substitute a sibling anchor.
  if(String(href).includes('#')) return undefined;
  return flat.find(n=>n.href?.split('#')[0]===href && n.index===Number(position.chapterDocIndex));
 }
 return flat.find(n=>n.index===Number(position?.chapterDocIndex) && n.label===position?.chapterTitle);
}
export function createContentsCommands({rendition,readPosition,onHistory,onSuccess,isCurrent}:{
 rendition:any;readPosition:()=>unknown;onHistory:(position:any)=>void;onSuccess:(node:ContentsNode)=>void;isCurrent:()=>boolean;
}) {
 let busy=false;
 return {jump:async(node:ContentsNode)=>{
  if(busy) throw new Error('正在定位，请稍候');
  if(!isCurrent()) throw new Error('图书已切换，请重新打开目录');
  if(!rendition) throw new Error('正文尚未准备好');
  busy=true;
  try {
   const position = readPosition();
   const previous = position && typeof position === 'object' ? { ...position } : position;
   await rendition.goToChapter(node.index,node.href,node.label);
   if(!isCurrent()) return;
   onHistory(previous);onSuccess(node);
  } finally {busy=false;}
 }};
}
