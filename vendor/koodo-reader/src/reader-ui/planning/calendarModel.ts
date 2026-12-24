import type {ReadingPlan} from './readingPlan';
/** Calendar arithmetic uses UTC for date-only values, so daylight saving cannot move a task. */
export function planDate(start:string,offset:number){const date=new Date(`${start}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+offset);return date.toISOString().slice(0,10);}
export function dateLabel(date:string){return `${Number(date.slice(0,4))}年${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日`;}
export function calendarDays(plan:ReadingPlan,today:string){
 const offset=(new Date(`${plan.start}T00:00:00Z`).getUTCDay()+6)%7,count=Math.ceil((28+offset)/7)*7;
 return Array.from({length:count},(_,i)=>{
  const day=i-offset,date=planDate(plan.start,day),inside=day>=0&&day<28,synthesis=inside&&day%7===6;
  const state=!inside?'outside':plan.done.includes(day)?'done':date<today?'overdue':synthesis?'synthesis':'reading';
  return {date,day:inside?day:null,today:date===today,synthesis,state};
 });
}
export function planProgress(plan:ReadingPlan){const done=new Set(plan.done);return {done:done.size,total:28,percent:Math.round(done.size/28*100),weeks:Array.from({length:4},(_,w)=>Array.from(done).filter(d=>d>=w*7&&d<w*7+7).length)};}
