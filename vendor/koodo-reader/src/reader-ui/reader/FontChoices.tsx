import React from 'react';
import { Button, Input, Message } from '../primitives/Controls';
import {ReaderIcon} from '../primitives/ReaderIcon';
import css from './AppearancePanel.module.css';
const FAVORITES_KEY='reader-ui:favorite-fonts:v1';
function readFavorites():string[]{try{const value=JSON.parse(localStorage.getItem(FAVORITES_KEY)||'[]');return Array.isArray(value)?value.filter(v=>typeof v==='string'):[];}catch{return [];}}
export function FontChoices({value,options,onChange,onManage,onReadSystem}:{value:string;options:{value:string;label:string}[];onChange:(value:string)=>void;onManage:()=>void;onReadSystem?:()=>void}) {
 const [query,setQuery]=React.useState(''),[favorites,setFavorites]=React.useState(readFavorites),[onlyFavorites,setOnlyFavorites]=React.useState(false),[error,setError]=React.useState('');
 const visible=options.filter(item=>(!onlyFavorites||favorites.includes(item.value))&&item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>Number(favorites.includes(b.value))-Number(favorites.includes(a.value)));
 const toggle=(font:string)=>{const next=favorites.includes(font)?favorites.filter(v=>v!==font):[...favorites,font];try{localStorage.setItem(FAVORITES_KEY,JSON.stringify(next));setFavorites(next);setError('');}catch{setError('常用字体保存失败，请检查存储空间。');}};
 return <section className={css.fontSection} aria-label="字体选择"><div className={css.numericHeading}><h3>字体</h3><Button size="sm" variant="ghost" aria-label="导入或管理字体" onClick={onManage}>管理字体</Button></div>
  <div className={css.fontTools}><Button size="sm" variant="ghost" tone="neutral" aria-pressed={!onlyFavorites} onClick={()=>setOnlyFavorites(false)}>全部字体</Button><Button size="sm" variant="ghost" tone="neutral" aria-pressed={onlyFavorites} onClick={()=>setOnlyFavorites(true)}>常用字体</Button>{onReadSystem&&<Button size="sm" variant="ghost" onClick={onReadSystem}>读取系统字体</Button>}</div>
  <Input type="search" aria-label="搜索可用字体" placeholder="搜索可用字体" value={query} onChange={event=>setQuery(event.target.value)}/>
  <div className={css.fontGrid} role="group" aria-label="正文字体">{visible.map(font=><div className={css.fontChoice} key={font.value}><Button className={css.fontName} variant="ghost" tone="neutral" title={font.label} aria-pressed={value===font.value} onClick={()=>onChange(font.value)} style={font.value==='Built-in font'?undefined:{fontFamily:font.value}}><span className={css.fontLabel}>{font.label}</span>{value===font.value&&<ReaderIcon name="check"/>}</Button>{font.value!=='Built-in font'&&<Button className={css.fontFavorite} size="xs" variant="ghost" tone="neutral" aria-pressed={favorites.includes(font.value)} aria-label={`${favorites.includes(font.value)?'取消收藏':'收藏字体'}：${font.label}`} onClick={()=>toggle(font.value)}>{favorites.includes(font.value)?'★':'☆'}</Button>}</div>)}</div>
  {!visible.length&&<p>{onlyFavorites?'还没有匹配的常用字体，点击字体旁的星标收藏。':'没有匹配的可用字体。'}</p>}
  {options.length<=1&&<p>尚未读取到系统字体，可点击“读取系统字体”重试，或通过管理字体导入。</p>}{error&&<Message error>{error}</Message>}
 </section>;
}
