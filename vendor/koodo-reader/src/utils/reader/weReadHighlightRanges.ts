import rangy from 'rangy/lib/rangy-core.js';
import 'rangy/lib/rangy-textrange';
import {weReadMarker} from './weReadLocalNotes';
/** Resolve against the current chapter DOM, never against remote offsets or a user selection. */
export function prepareWeReadHighlights(notes:any[],doc:Document):any[]{
 return notes.flatMap(note=>{
  const mark=weReadMarker(note);if(!mark)return [note];if(mark.pending||typeof note.text!=='string'||note.text.length<8)return [];
  const scope=rangy.createRange(doc);scope.selectNodeContents(doc.body);
  const found=scope.cloneRange();found.collapse(true);
  if(!found.findText(note.text,{withinRange:scope,caseSensitive:true}))return [];
  const next=found.cloneRange();next.collapse(false);
  if(next.findText(note.text,{withinRange:scope,caseSensitive:true}))return [];
  return [{...note,range:JSON.stringify({characterRange:found.toCharacterRange(doc.body),backward:false})}];
 });
}
