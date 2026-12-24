import React from 'react';
import {ToggleGroup} from '@flowstack-ui/brick';
import {Menu} from '../overlays/Menu';
import {Button} from '../primitives/Controls';
import {bookTagOptions} from '../adapters/bookTags';
import {PRIMARY_CATEGORIES} from '../../models/bookCategories';
import type Book from '../../models/Book';
import css from './LibraryWorkspace.module.css';
export function BookCategoryFilter({books,value,onChange}:{books:Book[];value:string;onChange:(value:string)=>void}) {
 const tags=React.useMemo(()=>bookTagOptions(books),[books]);
 return <div className={css.categoryRow}><span className={css.categoryLabel}>主分类</span><ToggleGroup.Root type="single" value={value.startsWith(':tag:')?':all':value||':all'} onValueChange={v=>{if(v)onChange(v===':all'?'':String(v));}} variant="ghost" tone="accent" size="sm" shape="pill" aria-label="图书主分类" className={css.categoryChoices}>
 <ToggleGroup.Item value=":all" aria-label="按分类筛选：全部分类">全部<span className={css.categoryCount}>{books.length}</span></ToggleGroup.Item>
 {PRIMARY_CATEGORIES.map(category=><ToggleGroup.Item key={category} value={category} aria-label={`按分类筛选：${category}`}>{category}<span className={css.categoryCount}>{books.filter(b=>b.primaryCategory===category).length}</span></ToggleGroup.Item>)}
 <ToggleGroup.Item value=":unclassified" aria-label="按分类筛选：未分类">未分类<span className={css.categoryCount}>{books.filter(b=>!b.primaryCategory||b.primaryCategory==='未分类').length}</span></ToggleGroup.Item>
 </ToggleGroup.Root>{tags.length>0&&<Menu trigger={<Button size="sm" variant="ghost">{value.startsWith(':tag:')?`标签：${value.slice(5)}`:'跨领域标签'}</Button>} actions={[{id:':clear',label:'清除标签筛选',onSelect:()=>onChange('')},...tags.map(o=>({id:o.tag,label:`${o.tag} · ${o.count}`,onSelect:()=>onChange(':tag:'+o.tag)}))]}/>}</div>;
}
