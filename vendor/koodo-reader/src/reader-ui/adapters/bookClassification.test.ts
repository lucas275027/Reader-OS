import {classificationInput,parseClassifications,applyClassification,classificationCategoryMatches,classificationFingerprint,ClassificationSaveError} from './bookClassification';
declare const it:any,expect:any,jest:any;
const book:any={key:'a',md5:'file',name:'真需求',author:'梁宁',description:'产品与商业',tags:['原有'],path:'/private',cover:'secret'};
const proposal:any={key:'a',category:'经济与商业',tags:['战略思维'],confidence:'high',reason:'聚焦商业问题',fingerprint:''};
it('sends bounded book metadata and never sends cover, path or notes',()=>{const input=classificationInput({...book,description:'文'.repeat(8000)});expect(input.description).toHaveLength(1200);expect(JSON.stringify(input)).not.toContain('secret');expect(JSON.stringify(input)).not.toContain('/private');});
it('allows only one fixed category and flat supplemental tags for requested unique books',()=>{
 const p={...proposal};delete p.fingerprint;
 expect(parseClassifications(JSON.stringify({books:[p]}),[book])[0]).toMatchObject({category:'经济与商业',fingerprint:classificationFingerprint(book)});
 for(const patch of [{category:'新分类'},{category:['经济与商业','思维与战略']},{tags:['政治/制度']},{confidence:'sure'},{key:'other'}])expect(()=>parseClassifications(JSON.stringify({books:[{...p,...patch}]}),[book])).toThrow();
 expect(()=>parseClassifications(JSON.stringify({books:[p,p]}),[book])).toThrow();expect(()=>parseClassifications('{"books":[]}',[book])).toThrow();
});
it('keeps tag membership independent from the one primary category',()=>{expect(classificationCategoryMatches({...book,primaryCategory:'经济与商业'},'思维与战略')).toBe(false);expect(classificationCategoryMatches(book,':unclassified')).toBe(true);expect(classificationCategoryMatches(book,':tag:原有')).toBe(true);});
it('applies over a fresh record, preserves tags/path, and refuses manual or changed records',async()=>{
 let current:any={...book,tags:['原有','后来新增'],path:'new-path'};const services:any={get:async()=>current,deleted:()=>false,publish:jest.fn(async(b:any)=>({...b,readerMetadataHeads:['accepted']})),save:async(b:any)=>{current=b},exclusive:async(job:any)=>job()};const p={...proposal,fingerprint:classificationFingerprint(book)};
 await applyClassification(p,services);expect(current).toMatchObject({primaryCategory:'经济与商业',categorySource:'ai',tags:['原有','后来新增','战略思维'],path:'new-path'});
 await expect(applyClassification(p,services)).rejects.toThrow();current={...book,primaryCategory:'未分类',categorySource:'manual'};await expect(applyClassification(p,services)).rejects.toThrow();current={...book,name:'changed'};await expect(applyClassification(p,services)).rejects.toThrow();
});
it('retries an accepted revision locally without republishing stale heads',async()=>{
 let current:any={...book},fail=true;const publish=jest.fn(async(b:any)=>({...b,readerMetadataHeads:['accepted']}));const services:any={get:async()=>current,deleted:()=>false,publish,save:async(b:any)=>{if(fail)throw Error('disk');current=b},exclusive:async(job:any)=>job()};let recovery:any;
 try{await applyClassification({...proposal,fingerprint:classificationFingerprint(book)},services);}catch(e){expect(e).toBeInstanceOf(ClassificationSaveError);recovery=(e as any).recovery;}
 fail=false;current={...current,path:'relinked'};await applyClassification({...proposal,fingerprint:classificationFingerprint(book)},services,recovery);expect(publish).toHaveBeenCalledTimes(1);expect(current.path).toBe('relinked');expect(current.primaryCategory).toBe('经济与商业');
});
it('does not trust AI provenance extras or overwrite newer metadata during recovery',async()=>{
 const raw={...proposal,manualOverride:true};delete raw.fingerprint;const parsed=parseClassifications(JSON.stringify({books:[raw]}),[book])[0];expect(parsed.manualOverride).toBeUndefined();
 const publish=jest.fn(),save=jest.fn(),current={...book,name:'新版资料'};const services:any={get:async()=>current,deleted:()=>false,publish,save,exclusive:async(job:any)=>job()};await expect(applyClassification(proposal,services,{before:book,accepted:{...book,primaryCategory:'经济与商业'} as any})).rejects.toThrow('资料已变化');expect(save).not.toHaveBeenCalled();expect(publish).not.toHaveBeenCalled();
});
