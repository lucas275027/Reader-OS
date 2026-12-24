export const validBookTags=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=30&&v.every(t=>typeof t==='string'&&t.length<=100&&/^[\p{L}\p{M}\p{N}_-]+(?:\/[\p{L}\p{M}\p{N}_-]+)*$/u.test(t)&&!/^\p{N}+$/u.test(t))&&new Set(v.map(t=>t.toLowerCase())).size===v.length;
export function parseBookTags(value:string):string[]{
 const unique=new Map<string,string>();value.split(/[,，、;；\n]+/).map(t=>t.trim().replace(/^#+/,'')).filter(Boolean).forEach(t=>{if(!unique.has(t.toLowerCase()))unique.set(t.toLowerCase(),t);});
 const tags=[...unique.values()];if(!validBookTags(tags))throw Error('分类标签最多 30 个，每个不超过 100 字；请用逗号分隔，不含空格或纯数字，层级用 / 分隔。');return tags;
}
export function bookMatchesTag(book:{tags?:string[]},tag:string):boolean {
 if(!tag)return true;if(tag===':untagged')return !book.tags?.length;
 const key=tag.toLowerCase();return (book.tags||[]).some(t=>t.toLowerCase()===key||t.toLowerCase().startsWith(key+'/'));
}
export function bookTagOptions(books:{tags?:string[]}[]):{tag:string;count:number}[]{
 const counts=new Map<string,{tag:string;count:number}>();
 for(const book of books){const seen=new Set<string>();for(const tag of book.tags||[]){const parts=tag.split('/');for(let i=1;i<=parts.length;i++){const label=parts.slice(0,i).join('/'),key=label.toLowerCase();if(seen.has(key))continue;seen.add(key);const old=counts.get(key);counts.set(key,{tag:old?.tag||label,count:(old?.count||0)+1});}}}
 return [...counts.values()].sort((a,b)=>a.tag<b.tag?-1:a.tag>b.tag?1:0);
}

export function bookTagSuggestions(books:{tags?:string[]}[]):{tag:string;count:number}[]{
 const counts=new Map<string,{tag:string;count:number}>();
 for(const book of books){const seen=new Set<string>();for(const tag of book.tags||[]){const key=tag.toLowerCase();if(seen.has(key))continue;seen.add(key);const old=counts.get(key);counts.set(key,{tag:old?.tag||tag,count:(old?.count||0)+1});}}
 return [...counts.values()].sort((a,b)=>b.count-a.count||a.tag.localeCompare(b.tag));
}
