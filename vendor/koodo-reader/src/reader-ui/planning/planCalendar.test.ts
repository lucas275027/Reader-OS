import {calendarDays,planProgress,planDate} from './calendarModel';import {createPlan} from './readingPlan';
declare const it:any,expect:any;
const make=(start:string)=>createPlan({goal:'test',minutes:30},[{key:'a',reason:'r',question:'q'}],start);
it('aligns Monday headers and preserves all28 dates across year and leap boundaries',()=>{
 const cells=calendarDays(make('2026-12-28'),'2026-12-29');expect(cells[0].date).toBe('2026-12-28');expect(cells.filter(c=>c.day!==null)).toHaveLength(28);expect(cells[27].date).toBe('2027-01-24');expect(cells.length%7).toBe(0);
 const sunday=calendarDays(make('2026-10-25'),'2026-10-25');expect(sunday[0].date).toBe('2026-10-19');expect(sunday[6].day).toBe(0);expect(sunday[34].day).toBe(null);
 expect(planDate('2024-02-28',1)).toBe('2024-02-29');expect(planDate('2024-02-28',2)).toBe('2024-03-01');
});
it('distinguishes done, overdue, today and synthesis without deriving completion from elapsed time',()=>{
 const plan={...make('2026-10-25'),done:[0,1,7]};const cells=calendarDays(plan,'2026-10-28').filter(c=>c.day!==null);
 expect(cells[0].state).toBe('done');expect(cells[2].state).toBe('overdue');expect(cells[3].today).toBe(true);expect(cells[3].state).toBe('reading');expect(cells[6].state).toBe('synthesis');
 expect(planProgress(plan)).toEqual({done:3,total:28,percent:11,weeks:[2,1,0,0]});
});
