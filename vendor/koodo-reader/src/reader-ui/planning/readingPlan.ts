export interface PlanBook {key:string;reason:string;question:string;}
export interface ReadingPlan {schema:1;goal:string;minutes:number;start:string;books:PlanBook[];done:number[];reflections:Record<string,string>;}
const KEY='reader-os:reading-plan:v1';
const text=(v:any,max:number)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function planCandidates(books:any[],locations:Record<string,any>,deleted:string[],category=''){
 const seen=new Set<string>();
 return books.filter(b=>b&&text(b.key,300)&&text(b.name,1000)&&!deleted.includes(b.key)&&Number(locations[b.key]?.percentage)!==1&&(!category||(category.startsWith(':primary:')?(b.primaryCategory||'未分类')===category.slice(9):(b.tags||[]).includes(category)))&&!seen.has(b.key)&&!!seen.add(b.key)).map(b=>({key:b.key,name:b.name.slice(0,120),primaryCategory:b.primaryCategory||'未分类',author:String(b.author||'').slice(0,100),description:String(b.description||'').slice(0,180),tags:(b.tags||[]).filter((v:any)=>typeof v==='string').slice(0,5).map((v:string)=>v.slice(0,60)),progress:Math.min(1,Math.max(0,Number(locations[b.key]?.percentage)||0))}));
}
export function parseRanking(raw:string,candidates:{key:string}[],options:{requireAll?:boolean}={}):PlanBook[]{
 if(raw.length>12000)throw Error('AI 返回过长，请重试');
 let data:any;try{data=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{throw Error('AI 未返回有效计划，请重试');}
 const list=data?.books,seen=new Set<string>();
 if(!Array.isArray(list)||!list.length||list.length>4||list.some(b=>!b||!text(b.key,300)||!candidates.some(c=>c.key===b.key)||seen.has(b.key)||!seen.add(b.key)||!text(b.reason,400)||!text(b.question,300)))throw Error('AI 计划包含无效或重复图书，请重试');
 if(options.requireAll&&list.length!==candidates.length)throw Error('AI 必须安排全部已选图书，请重试');
 return list.map(b=>({key:b.key,reason:b.reason.trim(),question:b.question.trim()}));
}
export function localDate(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function createPlan(settings:{goal:string;minutes:number},books:PlanBook[],start=localDate()):ReadingPlan{
 const plan:ReadingPlan={schema:1,goal:settings.goal.trim()||'建立知识联系，把阅读用于实际问题',minutes:settings.minutes,start,books,done:[],reflections:{}};
 validatePlan(plan);return plan;
}
export function validatePlan(p:any):asserts p is ReadingPlan{
 if(!p||p.schema!==1||!text(p.goal,500)||!Number.isInteger(p.minutes)||p.minutes<15||p.minutes>90||typeof p.start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.start)||!Number.isFinite(Date.parse(p.start))||new Date(p.start).toISOString().slice(0,10)!==p.start||!Array.isArray(p.done)||p.done.length>28||p.done.some((n:any)=>!Number.isInteger(n)||n<0||n>27)||!p.reflections||typeof p.reflections!=='object'||Array.isArray(p.reflections)||Object.entries(p.reflections).some(([k,v])=>!/^([0-9]|1[0-9]|2[0-7])$/.test(k)||typeof v!=='string'||v.length>1000))throw Error('阅读计划数据无效，未覆盖已有记录');
 parseRanking(JSON.stringify({books:p.books}),Array.isArray(p.books)?p.books:[]);
}
export function dayTasks(p:ReadingPlan,day:number){
 if(!Number.isInteger(day)||day<0||day>27)throw Error('计划日期无效');
 const week=Math.floor(day/7),book=p.books[Math.min(p.books.length-1,Math.floor(week*p.books.length/4))],reviewDays=[1,3,7].map(n=>day-n).filter(n=>n>=0),synthesis=day%7===6;
 const review=reviewDays.length?Math.max(3,Math.floor(p.minutes*.2)):0,recall=synthesis?p.minutes-review:Math.max(3,Math.floor(p.minutes*.2));
 return {book,reviewDays,read:p.minutes-review-recall,recall,review,synthesis};
}
export function readPlan(storage:Pick<Storage,'getItem'>=localStorage):ReadingPlan|null{
 const raw=storage.getItem(KEY);if(!raw)return null;if(raw.length>60000)throw Error('阅读计划数据过大');
 let p:any;try{p=JSON.parse(raw);}catch{throw Error('本机阅读计划读取失败，请保留记录后重试');}validatePlan(p);return p;
}
export const PLAN_CHANGED='reader-os:reading-plan-changed';
export function planBookKeys(){try{return readPlan()?.books.map(b=>b.key)||[];}catch{return [];}}
export function prioritizePlanBooks<T extends {key:string}>(books:T[],keys:string[]):T[]{const order=new Map(keys.map((key,i)=>[key,i]));return [...books].sort((a,b)=>(order.get(a.key)??Infinity)-(order.get(b.key)??Infinity));}
export function savePlan(p:ReadingPlan,storage:Pick<Storage,'setItem'>=localStorage){validatePlan(p);storage.setItem(KEY,JSON.stringify(p));if(typeof window!=='undefined')window.dispatchEvent(new Event(PLAN_CHANGED));}
