import React from 'react';
import { Button,Input,Message } from '../primitives/Controls';
import css from './NavigationWorkspace.module.css';
import {NavigationSearchField} from './NavigationSearchSlot';
export function NavigationSearch({commands,request}:{request?:{keyword:string;run:boolean;id:number}|null;commands:{search:(query:string)=>Promise<any[]>;jump:(item:any,highlight?:boolean)=>Promise<void>}}) {
 const [query,setQuery]=React.useState(''),[results,setResults]=React.useState<any[]|null>(null),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[jumping,setJumping]=React.useState(false);
 const sequence=React.useRef(0),mounted=React.useRef(true),jumpPending=React.useRef(false);
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;sequence.current++;};},[commands]);
 const input=React.useRef<HTMLInputElement>(null);
 const execute=async(keyword:string)=>{
  const request=++sequence.current;setError('');setBusy(true);
  try{const matches=await commands.search(keyword);if(mounted.current&&request===sequence.current)setResults(matches);}
  catch(reason){if(mounted.current&&request===sequence.current)setError(reason instanceof Error?reason.message:'搜索失败，请重试');}
  finally{if(mounted.current&&request===sequence.current)setBusy(false);}
 };
 React.useEffect(()=>{input.current?.focus({preventScroll:true});if(request){setQuery(request.keyword);setResults(null);setError('');if(request.run&&request.keyword.trim())void execute(request.keyword);}},[request,commands]);
 return <div className={css.workspace}><NavigationSearchField><form className={css.search} onSubmit={e=>{e.preventDefault();void execute(query);}}><Input ref={input} aria-label="搜索本书正文" placeholder="输入正文中的文字" value={query} onChange={e=>{setQuery(e.target.value);sequence.current++;setBusy(false);setResults(null);setError('');}}/><Button type="submit" disabled={!query.trim()}>{busy?'重新搜索':'搜索'}</Button></form></NavigationSearchField>{busy&&<><Message>正在搜索本书…</Message><Button onClick={()=>{sequence.current++;setBusy(false);}}>停止等待</Button></>}{error&&<Message error>{error}</Message>}{results&&<Message>{results.length?`找到 ${results.length} 处结果`:'没有找到匹配内容'}</Message>}{results?.map((item,index)=>{
  let chapter='';try{chapter=JSON.parse(item.cfi)?.chapterTitle || '';}catch{}
  return <article className={css.mark} key={`${item.cfi}:${index}`}><span className={css.meta}>{chapter || '本书正文'}</span><p className={css.quote}>{String(item.excerpt || item.text || '搜索结果')}</p><Button aria-disabled={jumping} onClick={async()=>{
   if(jumpPending.current)return;jumpPending.current=true;setJumping(true);setError('');
   try{await commands.jump(item,true);}catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'无法定位，请重试');}
   finally{jumpPending.current=false;if(mounted.current)setJumping(false);}
  }}>前往第 {index+1} 处结果</Button></article>;
 })}</div>;
}
