import React from 'react';
import {answerMarkdown} from './answerMarkdown';
import {Button,Textarea,Select,Message} from '../primitives/Controls';
import {ReaderIcon} from '../primitives/ReaderIcon';
import {Menu} from '../overlays/Menu';
import {Dialog} from '../overlays/Dialog';
import type {AiChatMessage} from '../../components/popups/popupAssist/interface';
import css from './AiPanel.module.css';
interface Props {
 bookTitle:string;chapter?:string;selectedText:string;messages:AiChatMessage[];answer?:string;
 configured:boolean|null;configurationError?:string;busy:boolean;error:string;question:string;
 embedded:boolean;canConfigure:boolean;service:string;services:{value:string;label:string}[];
 failedQuestion?:string;conversationRef:React.RefObject<HTMLDivElement>;inputRef:React.RefObject<HTMLTextAreaElement>;
 onQuestion:(text:string)=>void;onSend:(question:string)=>void;onRetry:()=>void;onStop:()=>void;
 onRefresh:()=>void;onConfigure:()=>void;onService:(service:string)=>void;onRemoveSelection:()=>void;
 onCopy:()=>Promise<void>;onExport:()=>void;onPoster:()=>void;hasAnswer:boolean;
 onDelete:(index:number)=>void;onClear:()=>void;
}
export function AiPanel(p:Props) {
 const [actionError,setActionError]=React.useState(''),[status,setStatus]=React.useState('');
 const [removal,setRemoval]=React.useState<number|'all'|null>(null);
 const mounted=React.useRef(true);React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const action=async(command:()=>void|Promise<void>,success:string)=>{
  setActionError('');setStatus('');try{await command();if(mounted.current)setStatus(success);}catch(reason){if(mounted.current)setActionError(reason instanceof Error?reason.message:'操作失败，请重试');}
 };
 const send=()=>{if(!p.busy&&p.question.trim())p.onSend(p.question);};
 const latest=p.messages.reduce((found,message,index)=>message.role==='assistant'?index:found,-1);
 const markdown=(content:string)=><div className={css.markdown} dangerouslySetInnerHTML={{__html:answerMarkdown(content)}}/>;
 return <section className={css.panel} aria-label="AI 问书">
  <div className={css.contextRow}><p className={css.context} title={[p.bookTitle,p.chapter].filter(Boolean).join(' · ')}>{[p.bookTitle,p.chapter].filter(Boolean).join(' · ') || '当前阅读内容'}</p><Menu trigger={<Button size="xs" variant="ghost" tone="neutral" aria-label="问书记录更多操作"><ReaderIcon name="more"/></Button>} actions={[
   {id:'clear',label:'清空本书问答记录',danger:true,disabled:p.busy||!p.messages.length,onSelect:()=>setRemoval('all')},
   {id:'export',label:'导出对话',disabled:p.busy||!p.messages.length,onSelect:()=>void action(p.onExport,'对话文件已生成')}
  ]}/></div>
  {p.configured===null?<Message>正在读取 AI 问书配置…</Message>:!p.configured?<section className={css.empty}><h3>{p.configurationError?'暂时无法连接 AI 问书':'尚未配置 AI 问书'}</h3><p>{p.configurationError || (p.embedded?'请在 Obsidian 的 Reader OS 设置中配置接口地址、模型和 API Key。':'选择已配置的阅读助手服务，或前往设置添加服务。')}</p><div className={css.actions}>{p.canConfigure&&<Button onClick={p.onConfigure}>前往 AI 问书设置</Button>}<Button onClick={p.onRefresh}>重新检查配置</Button></div></section>:null}
  {!p.embedded&&<Select label="阅读助手服务" value={p.service} options={[{value:'',label:'请选择服务'},...p.services]} onChange={p.onService}/>}
  {p.configured&&<>
   <div onScroll={e=>{const el=e.currentTarget;el.dataset.followPaused=String(el.scrollHeight-el.clientHeight-el.scrollTop>48);}} ref={p.conversationRef} className={css.conversation} aria-label="问书对话" aria-busy={p.busy}>
    {p.selectedText&&<section className={css.selection} aria-label="所选原文"><blockquote>{p.selectedText}</blockquote><Button size="xs" variant="ghost" tone="neutral" aria-label="移除选中文字" disabled={p.busy} onClick={p.onRemoveSelection}>×</Button></section>}
    {!p.messages.length&&!p.busy&&<div className={css.empty}><p>读到这里，有什么想聊的？</p><span>可以围绕当前章节或划线内容提问。</span></div>}
    {p.messages.map((message,index)=><article key={`${index}:${message.role}`} aria-label={message.role==='user'?'你的问题':'AI 回答'} className={message.role==='user'?css.user:css.assistant}>
     {message.role==='user'?<p className={css.question}>{message.content}</p>:markdown(message.content)}
     {message.role==='assistant'&&!p.busy&&<footer className={css.answerActions}>
      {index===latest&&<><Button size="xs" variant="ghost" tone="neutral" onClick={()=>void action(p.onCopy,'回答已复制')}>复制回答</Button><Button size="xs" variant="ghost" tone="neutral" onClick={p.onPoster}>生成海报</Button></>}
      <Menu trigger={<Button size="xs" variant="ghost" tone="neutral" aria-label={`第${index+1}条消息更多操作`}><ReaderIcon name="more"/></Button>} actions={[
       {id:'delete',label:'删除这条问答',danger:true,onSelect:()=>setRemoval(index)},
       {id:'clear',label:'清空本书问答记录',danger:true,onSelect:()=>setRemoval('all')},
       {id:'export',label:'导出对话',group:'export',onSelect:()=>void action(p.onExport,'对话文件已生成')}
      ]}/>
     </footer>}
    </article>)}
    {p.answer&&<article className={css.assistant} aria-label="AI 回答">{markdown(p.answer)}</article>}
    {p.busy&&<div className={css.thinking} role="status"><span className={css.pulse}/>正在结合阅读内容思考…</div>}
    {p.error&&<div className={css.feedback}><Message error>{p.error}</Message>{p.failedQuestion&&<Button size="sm" onClick={p.onRetry}>重试上次问题</Button>}</div>}
   </div>
   {actionError&&<Message error>{actionError}</Message>}{status&&<Message>{status}</Message>}
   <form className={css.composer} onSubmit={event=>{event.preventDefault();send();}}>
    <div className={css.quickPrompts} aria-label="快捷提问">{['总结当前章节','解释核心概念','提炼关键观点'].map(question=><Button key={question} size="sm" variant="soft" tone="neutral" disabled={p.busy} onClick={()=>p.onSend(question)}>{question}</Button>)}</div>
    <div className={css.inputRow}><Textarea className={css.input} autoResize minRows={1} maxRows={4} ref={p.inputRef} aria-label="你的问题" placeholder={p.selectedText?'围绕划线内容，继续提问…':'提出问题，聊聊你读到的内容…'} value={p.question} onChange={event=>p.onQuestion(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();send();}}}/>
     {p.busy?<Button size="sm" shape="pill" variant="solid" tone="accent" aria-label="停止生成" onClick={p.onStop}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg></Button>:<Button size="sm" shape="pill" variant="solid" tone="accent" type="submit" aria-label="发送问题" disabled={!p.question.trim()}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20V4m-6 6 6-6 6 6"/></svg></Button>}
    </div>
   </form>
  </>}
  <Dialog open={removal!==null} label={removal==='all'?'清空本书问答记录？':'删除这条问答？'} onClose={()=>setRemoval(null)} footer={<><Button onClick={()=>setRemoval(null)}>取消</Button><Button tone="danger" variant="solid" disabled={p.busy} onClick={()=>{if(p.busy||removal===null)return;if(removal==='all')p.onClear();else p.onDelete(removal);setRemoval(null);setStatus('问答记录已删除');}}>确认删除</Button></>}><p>{removal==='all'?'将删除当前图书的全部问答记录。':'将删除这条回答和对应的问题。'}图书、划线和笔记不受影响，删除后无法恢复。</p></Dialog>
 </section>;
}
