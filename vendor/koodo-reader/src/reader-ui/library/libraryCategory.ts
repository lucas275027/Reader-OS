import {useSyncExternalStore} from 'react';
import {PRIMARY_CATEGORIES} from '../../models/bookCategories';
let category='';
const listeners=new Set<()=>void>();
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export function setLibraryCategory(value:string){
 const next=value===''||value===':unclassified'||PRIMARY_CATEGORIES.includes(value as any)||value.startsWith(':tag:')&&value.length<=200?value:'';
 if(next===category)return;category=next;listeners.forEach(listener=>listener());
}
export function useLibraryCategory():[string,typeof setLibraryCategory]{return [useSyncExternalStore(subscribe,()=>category,()=>''),setLibraryCategory];}
