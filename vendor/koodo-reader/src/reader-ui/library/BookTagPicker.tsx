import React from 'react';
import {ToggleGroup} from '@flowstack-ui/brick';
import {Button,Field,Input} from '../primitives/Controls';
import {parseBookTags} from '../adapters/bookTags';
import css from './BookTagPicker.module.css';
export interface BookTagSuggestion {tag:string;count:number;}
export function BookTagPicker({value,onChange,suggestions=[],disabled=false,inputRef}:{value:string;onChange:(text:string)=>void;suggestions?:BookTagSuggestion[];disabled?:boolean;inputRef?:React.RefObject<HTMLInputElement>}){
 const [query,setQuery]=React.useState(''),[expanded,setExpanded]=React.useState(false),[error,setError]=React.useState('');
 const queryId=React.useId(),hintId=React.useId();
 let selected:string[]=[];try{selected=parseBookTags(value);}catch{/* Save owns validation for incomplete typed tags. */}
 const matches=suggestions.filter(o=>o.tag.toLowerCase().includes(query.trim().toLowerCase())),visible=expanded||query?matches:matches.slice(0,8);
 const change=(next:string[])=>{
  try{const current=parseBookTags(value),shown=new Set(visible.map(o=>o.tag.toLowerCase()));
   const kept=current.filter(t=>!shown.has(t.toLowerCase()));
   onChange(parseBookTags([...kept,...next.map(t=>current.find(v=>v.toLowerCase()===t.toLowerCase())||t)].join(',')).join(', '));setError('');
  }catch(reason){setError(reason instanceof Error?reason.message:'请先修正标签格式');}
 };
 return <div className={css.picker}><Field label="跨领域标签" error={error}><Input ref={inputRef} aria-label="跨领域标签" aria-describedby={hintId} disabled={disabled} placeholder="例如：系统思考，经济/制度" value={value} onChange={e=>{setError('');onChange(e.currentTarget.value);}}/></Field><small id={hintId} className={css.hint}>多个标签用逗号分隔，标签不会改变主分类。{suggestions.length?'也可以从下方已有标签中点选。':'保存后可在书架筛选，并显示在 Obsidian 标签中。'}</small>
 {!!suggestions.length&&<section className={css.suggestions} aria-label="已有标签备选"><div className={css.heading}><label htmlFor={queryId}>已有标签 <span>{suggestions.length}</span></label><Input id={queryId} size="sm" type="search" aria-label="搜索已有标签" placeholder="搜索已有标签" disabled={disabled} value={query} onChange={e=>setQuery(e.currentTarget.value)}/></div>
  <ToggleGroup.Root type="multiple" aria-label="已有分类标签" variant="ghost" tone="accent" size="sm" shape="pill" className={css.choices} disabled={disabled} value={visible.filter(o=>selected.some(t=>t.toLowerCase()===o.tag.toLowerCase())).map(o=>o.tag)} onValueChange={v=>change(Array.isArray(v)?v:[])}>{visible.map(o=><ToggleGroup.Item key={o.tag} value={o.tag} aria-label={`选择已有标签：${o.tag}`} title={o.tag}><span>{o.tag}</span><small>{o.count}</small></ToggleGroup.Item>)}</ToggleGroup.Root>
  {!matches.length&&<p className={css.empty}>没有匹配的已有标签，可在上方输入新标签。</p>}
  {!query&&matches.length>8&&<Button variant="ghost" tone="neutral" size="sm" disabled={disabled} onClick={()=>setExpanded(!expanded)}>{expanded?'收起标签':`展开全部 ${matches.length} 个标签`}</Button>}
 </section>}</div>;
}
