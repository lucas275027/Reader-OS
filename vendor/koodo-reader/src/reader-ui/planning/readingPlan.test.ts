import {planCandidates,parseRanking,createPlan,dayTasks,readPlan,savePlan,prioritizePlanBooks,planBookKeys} from './readingPlan';
declare const it:any,expect:any,jest:any;
const books:any=[{key:'a',name:'A',author:'Author',description:'x'.repeat(900),tags:['系统'],path:'/private',cover:'secret'},{key:'b',name:'B',tags:[]}];
it('bounds metadata context and excludes deleted or completed books without exposing files',()=>{
 const result=planCandidates(books,{a:{percentage:.2}},['b']);expect(result).toHaveLength(1);expect(result[0].progress).toBe(.2);expect(result[0].description.length).toBeLessThanOrEqual(180);expect(JSON.stringify(result)).not.toContain('/private');expect(JSON.stringify(result)).not.toContain('secret');
});
it('rejects unknown/duplicate AI book ids and malformed rationale',()=>{
 for(const value of [{books:[{key:'z',reason:'r',question:'q'}]},{books:[{key:'a',reason:'r',question:'q'},{key:'a',reason:'r',question:'q'}]},{books:[]}])expect(()=>parseRanking(JSON.stringify(value),books)).toThrow();
 expect(parseRanking('{"books":[{"key":"b","reason":"基础","question":"为什么？"}]}',books)[0].key).toBe('b');
});
it('keeps every day within budget and offers only previously-read review cues',()=>{
 const p=createPlan({goal:'test',minutes:15},[{key:'a',reason:'r',question:'q'},{key:'b',reason:'r',question:'q'}],'2026-10-25');
 for(let day=0;day<28;day++){const t=dayTasks(p,day);expect(t.read+t.recall+t.review).toBe(15);expect(t.reviewDays.every((v:number)=>v>=0&&v<day)).toBe(true);}
 expect(dayTasks(p,0).reviewDays).toEqual([]);expect(dayTasks(p,7).reviewDays).toContain(0);expect(dayTasks(p,6).read).toBe(0);
});
it('validates persisted state and surfaces disk failure without overwriting silently',()=>{
 const p=createPlan({goal:'test',minutes:30},[{key:'a',reason:'r',question:'q'}],'2026-10-25');
 const storage:any={getItem:()=>JSON.stringify(p),setItem:jest.fn()};expect(readPlan(storage)?.goal).toBe('test');savePlan(p,storage);expect(storage.setItem).toHaveBeenCalled();storage.getItem=()=>'{bad';expect(()=>readPlan(storage)).toThrow();storage.setItem=()=>{throw Error('quota')};expect(()=>savePlan(p,storage)).toThrow('quota');
});
it('requires every manually selected book while automatic mode may choose a subset',()=>{
 const raw=JSON.stringify({books:[{key:'a',reason:'r',question:'q'}]});expect(parseRanking(raw,books)).toHaveLength(1);expect(()=>parseRanking(raw,books,{requireAll:true})).toThrow('全部');
 const full=JSON.stringify({books:[{key:'b',reason:'r',question:'q'},{key:'a',reason:'r',question:'q'}]});expect(parseRanking(full,books,{requireAll:true}).map(b=>b.key)).toEqual(['b','a']);
});

it('prioritizes plan order without adding absent books or mutating the shelf',()=>{const shelf=[{key:'a'},{key:'b'},{key:'c'},{key:'d'}];expect(prioritizePlanBooks(shelf,['c','b','missing']).map(b=>b.key)).toEqual(['c','b','a','d']);expect(shelf.map(b=>b.key)).toEqual(['a','b','c','d']);});
it('does not break the bookshelf when a local plan is malformed',()=>{localStorage.setItem('reader-os:reading-plan:v1','bad');try{expect(planBookKeys()).toEqual([]);}finally{localStorage.clear();}});
