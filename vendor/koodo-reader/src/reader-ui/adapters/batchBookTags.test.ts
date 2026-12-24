import {addBatchBookTags} from './batchBookTags';
declare const it:any,expect:any,jest:any;
it('reads current records inside the lock and appends tags idempotently without replacing existing values',async()=>{
 const db:any={a:{key:'a',name:'A',tags:['原有']},b:{key:'b',name:'B',tags:['已有','系统思考']}};let locked=false;
 const publish=jest.fn(async b=>({...b,readerMetadataHeads:['accepted']}));
 const service:any={get:async(key:string)=>{expect(locked).toBe(true);return db[key]},publish,save:async(b:any)=>{db[b.key]=b},exclusive:async(job:any)=>{locked=true;try{return await job()}finally{locked=false}}};
 const result=await addBatchBookTags(['a','a','b'],['系统思考'],service);
 expect(result).toMatchObject({saved:1,skipped:1,failed:[],remaining:0});expect(db.a.tags).toEqual(['原有','系统思考']);expect(db.b.tags).toEqual(['已有','系统思考']);
 await addBatchBookTags(['a','b'],['系统思考'],service);expect(publish).toHaveBeenCalledTimes(1);
});
it('reports individual failures while completing other books and stops between books when cancelled',async()=>{
 const saved:string[]=[],controller=new AbortController();
 const service:any={get:async(key:string)=>key==='missing'?null:{key,name:key,tags:[]},publish:async(b:any)=>{if(b.key==='bad')throw Error('disk denied');return b},save:async(b:any)=>{saved.push(b.key)},exclusive:async(job:any)=>job()};
 const result=await addBatchBookTags(['missing','bad','good'],['分类'],service);
 expect(result.saved).toBe(1);expect(result.failed.map(f=>f.key)).toEqual(['missing','bad']);
 const stopped=await addBatchBookTags(['one','two'],['分类'],service,{signal:controller.signal,onProgress:()=>controller.abort()});
 expect(stopped).toMatchObject({saved:1,remaining:1});expect(saved).not.toContain('two');
});
it('validates before writing and does not publish unresolved conflicting metadata',async()=>{
 const service:any={get:async()=>({key:'a',name:'A',readerMetadataConflicts:[{},{}]}),publish:jest.fn(),save:jest.fn(),exclusive:async(job:any)=>job()};
 await expect(addBatchBookTags(['a'],[],service)).rejects.toThrow();
 const result=await addBatchBookTags(['a'],['分类'],service);expect(result.failed).toHaveLength(1);expect(service.publish).not.toHaveBeenCalled();
});
it('recovers an accepted Vault revision after local persistence fails without publishing stale heads again',async()=>{
 let current:any={key:'a',name:'A',md5:'file',path:'old-path',tags:['原有'],readerMetadataHeads:['before']},failSave=true;
 const publish=jest.fn(async(b:any)=>{if(publish.mock.calls.length>1)throw Error('stale heads');return {...b,readerMetadataHeads:['accepted']}});
 const services:any={get:async()=>current,publish,save:async(b:any)=>{if(failSave)throw Error('local disk');current=b},exclusive:async(job:any)=>job()};
 const first=await addBatchBookTags(['a'],['分类'],services);expect(first.failed).toHaveLength(1);
 current={...current,path:'relinked-path'};failSave=false;
 const retried=await addBatchBookTags(['a'],['分类'],services,{recoveries:first.failed});
 expect(retried.saved).toBe(1);expect(retried.failed).toHaveLength(0);expect(publish).toHaveBeenCalledTimes(1);
 expect(current).toMatchObject({tags:['原有','分类'],readerMetadataHeads:['accepted'],path:'relinked-path'});
});
