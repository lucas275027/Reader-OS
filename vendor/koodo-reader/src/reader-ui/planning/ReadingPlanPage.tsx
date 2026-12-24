import {STATE_STATUS,getReaderStateStatus} from '../../utils/reader/readerStateSync';
import {PRIMARY_CATEGORIES} from '../../models/bookCategories';
import React from 'react';
import type Book from '../../models/Book';
import DatabaseService from '../../utils/storage/databaseService';
import BookUtil from '../../utils/file/bookUtil';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
import {requestReaderCenterAi,openReaderCenterAiSettings} from '../../utils/reader/readerCenterHostBridge';
import {Button,Field,Input,Textarea,Select,Message} from '../primitives/Controls';
import {ReadingPlan,planCandidates,parseRanking,createPlan,dayTasks,readPlan,savePlan,localDate,PLAN_CHANGED} from './readingPlan';
import {PlanBookPicker} from './PlanBookPicker';
import {PlanCalendar} from './PlanCalendar';
import {dateLabel,planDate} from './calendarModel';
import css from './ReadingPlanPage.module.css';
export function ReadingPlanPage(){
 const [books,setBooks]=React.useState<Book[]>([]),[loaded,setLoaded]=React.useState(false),[plan,setPlan]=React.useState<ReadingPlan|null>(null),[editing,setEditing]=React.useState(false),[goal,setGoal]=React.useState(''),[minutes,setMinutes]=React.useState('30'),[category,setCategory]=React.useState(''),[day,setDay]=React.useState(0),[error,setError]=React.useState(''),[status,setStatus]=React.useState(''),[busy,setBusy]=React.useState(false),[loadRevision,reload]=React.useState(0);
 const [selectionMode,setSelectionMode]=React.useState<'manual'|'auto'>('manual'),[chosenKeys,setChosenKeys]=React.useState<string[]>([]);
 const remoteRevision=React.useRef(0);
 const [syncStatus,setSyncStatus]=React.useState<{text:string;error:boolean}|null>(getReaderStateStatus);
 React.useEffect(()=>{const status=(e:Event)=>setSyncStatus((e as CustomEvent).detail);window.addEventListener(STATE_STATUS,status);return()=>window.removeEventListener(STATE_STATUS,status);},[]);
 React.useEffect(()=>{const changed=(e:Event)=>{if(!(e as CustomEvent).detail?.remote)return;remoteRevision.current++;if(editing||busy)setStatus("另一设备已更新计划，本页草稿已保留；重新生成会替换同步计划。");else reload(n=>n+1);};window.addEventListener(PLAN_CHANGED,changed);return()=>window.removeEventListener(PLAN_CHANGED,changed);},[editing,busy]);
 const headingRef=React.useRef<HTMLHeadingElement|null>(null);
 React.useEffect(()=>{headingRef.current?.focus();},[]);
 const controller=React.useRef<AbortController|null>(null);
 React.useEffect(()=>{
  let active=true;setLoaded(false);setError('');
  try{const saved=readPlan();setPlan(saved);setEditing(!saved);setSelectionMode('manual');setChosenKeys(saved?.books.map(b=>b.key)||[]);if(saved){setGoal(saved.goal);setMinutes(String(saved.minutes));setDay(Math.max(0,Math.min(27,Math.floor((Date.parse(localDate())-Date.parse(saved.start))/86400000))));}}catch(e){setError(e instanceof Error?e.message:'计划读取失败');setPlan(null);setEditing(true);setChosenKeys([]);}
  DatabaseService.getAllRecords('books').then(records=>{if(active){setBooks(records||[]);setLoaded(true);}},()=>{if(active)setError('书库读取失败，请关闭后重新打开');});
  return()=>{active=false;controller.current?.abort();controller.current=null;};
 },[loadRevision]);
 const deleted=ConfigService.getAllListConfig('deletedBooks')||[],locations=ConfigService.getAllMapConfig('recordLocation')||{};
 const available=planCandidates(books,locations,deleted);
 const candidates=planCandidates(books,locations,deleted,category),tags=Array.from(new Set(books.filter(b=>!deleted.includes(b.key)).flatMap(b=>b.tags||[]))).sort();
 const persist=(next:ReadingPlan)=>{try{savePlan(next);setPlan(next);setStatus('已保存到本机');setError('');return true;}catch{setError('本机保存失败，请检查可用空间；已有计划未被覆盖。');return false;}};
 const cancel=()=>{controller.current?.abort();controller.current=null;setBusy(false);setStatus('已停止等待，原计划保留。');};
 const generate=async()=>{
  if(busy)return;setError('');setStatus('');
  const observedRemoteRevision=remoteRevision.current;
  const budget=Number(minutes);
  if(!Number.isInteger(budget)||budget<15||budget>90||goal.length>500){setError('每天时间请填写15—90的整数，目标不超过500字');return;}
  const manual=selectionMode==='manual',source=manual?available.filter(b=>chosenKeys.includes(b.key)):candidates;
  if(manual&&(chosenKeys.length<1||chosenKeys.length>4||source.length!==chosenKeys.length)){setError('请选1—4本可阅读的图书；已移除或已读完的书请从已选列表移除。');return;}
  if(!source.length||source.length>80){setError(source.length?'候选超过80本，请选择分类缩小范围。':'当前范围没有未读完的图书，请调整分类或导入图书。');return;}
  const context=JSON.stringify({goal:goal.trim()||'建立知识联系，把阅读用于实际问题',minutes:budget,selectionMode,books:source});
  if(context.length>38000){setError('书目资料过多，请选择分类缩小范围。');return;}
  const task=new AbortController();controller.current=task;setBusy(true);
  try{
   const raw=await requestReaderCenterAi({purpose:'reading-plan',bookKey:'reading-plan',bookTitle:'我的书库',chapter:'四周启动计划',question:manual?'为全部已选书目安排阅读顺序，每本都要保留；返回约定JSON，不虚构章节。':'结合目标推荐1—4本书，返回约定JSON，不虚构章节。',selectedText:'',history:[],context},{signal:task.signal,timeoutMs:90000});
   if(task.signal.aborted||controller.current!==task)return;
   if(remoteRevision.current!==observedRemoteRevision)throw Error("另一设备已更新计划，本次生成结果未保存，请重新安排");
   // Recheck eligibility after the request: sync may have removed a book in the meantime.
   const fresh=await DatabaseService.getAllRecords('books');
   if(task.signal.aborted||controller.current!==task)return;
   const eligible=planCandidates(fresh,ConfigService.getAllMapConfig('recordLocation')||{},ConfigService.getAllListConfig('deletedBooks')||[],manual?'':category);
   if(remoteRevision.current!==observedRemoteRevision)throw Error("另一设备已更新计划，本次生成结果未保存，请重新安排");
   const ranking=parseRanking(raw,source,{requireAll:manual});if(ranking.some(r=>!eligible.some(b=>b.key===r.key)))throw Error('书库已变化，请重新生成计划');
   const next=createPlan({goal,minutes:budget},ranking);if(persist(next)){setBooks(fresh);setEditing(false);setDay(0);setStatus('计划已生成并保存到本机。');}
  }catch(e){if(!task.signal.aborted)setError(e instanceof Error?e.message:'生成失败，请重试');}finally{if(controller.current===task){controller.current=null;setBusy(false);}}
 };
 const current=plan?dayTasks(plan,day):null,byKey=new Map(books.map(b=>[b.key,b]));
 const openBook=async(key:string)=>{try{const fresh=await DatabaseService.getRecord(key,'books');if(!fresh||(ConfigService.getAllListConfig('deletedBooks')||[]).includes(key))throw Error('这本书已不在书库中，请重新安排计划');await BookUtil.redirectBook(fresh);}catch(e){setError(e instanceof Error?e.message:'无法打开图书');}};
 const title=(key:string)=>byKey.get(key)?.name||'图书已移除';
 return <section className={css.page} aria-label="阅读计划页面"><header className={css.pageHeader}><div><h1 tabIndex={-1} ref={headingRef}>阅读计划</h1><p>{!editing&&plan?plan.goal:'围绕目标阅读，让知识留下来。'}</p></div><div className={css.pageActions}>{editing?<><Button disabled={busy||!plan} onClick={()=>reload(n=>n+1)}>返回原计划</Button>{busy?<Button onClick={cancel}>停止等待</Button>:<Button variant="solid" tone="accent" disabled={!loaded||(selectionMode==='manual'?!chosenKeys.length:!candidates.length)} onClick={()=>void generate()}>生成 AI 计划</Button>}</>:<Button onClick={()=>{setEditing(true);setStatus('');setError('');}}>重新安排</Button>}</div></header>
 <div className={css.workspace}>{syncStatus&&<Message error={syncStatus.error}>{syncStatus.text}</Message>}{error&&<Message error>{error}</Message>}{status&&<Message>{status}</Message>}{!loaded&&<Message>正在读取书库…</Message>}
 {editing?<div className={css.setupLayout}><div className={css.setupPreferences}><div className={css.intro}><span className={css.eyebrow}>四周启动计划</span><h3>从读过，到理解和运用</h3><p>先决定这四周要读哪些书，再根据每天可用时间安排阅读、回忆与复习；不要求赶进度读完。</p></div><Field label="阅读目标（可选）"><Textarea aria-label="阅读目标" maxLength={500} value={goal} disabled={busy} placeholder="例如：建立系统思考框架，用于工作中的决策" onChange={e=>setGoal(e.currentTarget.value)}/></Field><div className={css.settings}><Field label="每天可用时间（分钟）"><Input aria-label="每天可用时间" inputMode="numeric" value={minutes} disabled={busy} onChange={e=>setMinutes(e.currentTarget.value)}/></Field><Select label="选书方式" value={selectionMode} onChange={v=>{if(!busy)setSelectionMode(v as 'manual'|'auto');}} options={[{value:'manual',label:'自己选择图书'},{value:'auto',label:'AI 帮我选书'}]}/></div></div><div className={css.setupBooks}>{selectionMode==='manual'?<PlanBookPicker books={available} selected={chosenKeys} onChange={setChosenKeys} disabled={busy} titles={Object.fromEntries(books.map(b=>[b.key,b.name]))}/>:<><Select label="书目范围" value={category||':all'} onChange={v=>{if(!busy)setCategory(v===':all'?'':v);}} options={[{value:':all',label:'全部未读完图书'},...[...PRIMARY_CATEGORIES,'未分类'].map(c=>({value:':primary:'+c,label:'主分类 · '+c})),...tags.map(t=>({value:t,label:t}))]}/><p className={css.muted}>当前候选 {candidates.length} 本 · 自动排除回收站和已读完图书</p></>}<div className={css.method}><strong>阅读 → 闭书回忆 → 间隔复习 → 每周整合</strong><p>AI 请求只会发送所选书目（自动模式为当前候选范围）的书名、作者、分类、简介片段、阅读进度，以及你填写的目标和时间。使用“AI 问书”中配置的服务；不发送正文、笔记、封面或文件路径。</p><Button disabled={busy} onClick={()=>openReaderCenterAiSettings()}>AI 服务设置</Button></div>{busy&&<Message>正在分析书目与阅读顺序，通常需要几十秒…</Message>}</div></div>:plan&&current&&<div className={css.planLayout}><div className={css.planPrimary}><PlanCalendar plan={plan} day={day} onSelect={setDay} title={title}/><details className={css.order}><summary>阅读路线 · {plan.books.length} 本书</summary>{plan.books.map((b,i)=><div className={css.book} key={b.key}><strong>{String(i+1).padStart(2,'0')} · {title(b.key)}</strong><p>{b.reason}</p><p className={css.muted}>书籍阅读进度：{Math.round(Math.min(1,Math.max(0,Number(locations[b.key]?.percentage)||0))*100)}% · 与计划任务完成率分开统计</p><p className={css.muted}>带着问题读：{b.question}</p></div>)}</details></div><div className={css.planDetail}><div className={css.selectedHeading}><div><span className={css.eyebrow}>所选日期 · 第 {day+1} 天</span><h4>{dateLabel(planDate(plan.start,day))}</h4></div><div><Button size="sm" disabled={day===0} onClick={()=>setDay(day-1)}>前一天</Button><Button size="sm" disabled={day===27} onClick={()=>setDay(day+1)}>后一天</Button></div></div><article className={css.today}><span className={css.eyebrow}>第 {Math.floor(day/7)+1} 周 · {current.synthesis?'整合日':'阅读日'}</span><h3>{title(current.book.key)}</h3><p className={css.question}>{current.book.question}</p>{current.read>0&&<div className={css.task}><strong>{current.read} 分钟</strong><div><h4>带着问题阅读</h4><p>从当前进度继续。先扫读标题与结构，再精读与问题有关的段落；不必为赶进度读完。</p><Button disabled={!byKey.has(current.book.key)||deleted.includes(current.book.key)} onClick={()=>void openBook(current.book.key)}>继续阅读</Button></div></div>}<div className={css.task}><strong>{current.recall} 分钟</strong><div><h4>{current.synthesis?'每周整合':'闭书回忆'}</h4><p>{current.synthesis?'比较本周与之前读过的内容：哪些观点相同，哪些条件不同？写一个可以尝试的实际行动。':'合上书，用自己的话说出3个要点和1个例子。想不起来再回看，检查遗漏或误解。'}</p></div></div>{current.review>0&&<div className={css.task}><strong>{current.review} 分钟</strong><div><h4>间隔复习</h4><p>先回忆再核对：第 {current.reviewDays.map(d=>d+1).join('、')} 天的要点。未完成的任务可调整安排，不必补做全部。</p><p className={css.muted}>{current.reviewDays.map(d=>plan.done.includes(d)?`第${d+1}天：${plan.reflections[String(d)]||'未写回顾'}`:`第${d+1}天：尚未标记完成`).join('；')}</p></div></div>}<Field label="今天留下的一点收获（可选）"><Textarea aria-label="今日收获" maxLength={1000} placeholder="用自己的话写一个观点、疑问或行动。" value={plan.reflections[String(day)]||''} onChange={e=>persist({...plan,reflections:{...plan.reflections,[String(day)]:e.currentTarget.value}})}/></Field><Button variant={plan.done.includes(day)?'outline':'solid'} tone="accent" aria-pressed={plan.done.includes(day)} onClick={()=>persist({...plan,done:plan.done.includes(day)?plan.done.filter(d=>d!==day):[...plan.done,day].sort((a,b)=>a-b)})}>{plan.done.includes(day)?'已完成 · 撤销':'标记完成'}</Button></article></div></div>}
 <details className={css.sources}><summary>计划采用什么方法？</summary><p>计划与收获记录会写入 Vault，由网盘同步到其他设备；未同步的修改保留在本机。完成由你确认，书籍进度不会自动算作任务完成。</p><p>目标导向、主动回忆、间隔复习和跨书比较。复习默认参考前1、3、7天；这只是可调整的安排，不是适合所有人的最佳间隔。时间分配用于控制负担，不代表已精确估算书籍难度。</p><p><a href="https://doi.org/10.1038/s44159-022-00089-1" target="_blank" rel="noreferrer">间隔与回忆练习研究综述</a> · <a href="https://www.cmu.edu/teaching/principles/learning.html" target="_blank" rel="noreferrer">目标导向学习原则</a></p></details></div></section>;
}
