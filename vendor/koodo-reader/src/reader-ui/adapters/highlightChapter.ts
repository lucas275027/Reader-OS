/** Frame names are UI metadata, not reading anchors. Only PDF frames encode an index. */
export function highlightChapterIndex(format:string,frameId:string,current:number):number {
 if(format!=='PDF')return current;
 const suffix=frameId.match(/^(?:.*[^-])-(\d+)$/)?.[1];
 if(suffix===undefined)return current;
 const index=Number(suffix);
 return Number.isSafeInteger(index)?index:current;
}
