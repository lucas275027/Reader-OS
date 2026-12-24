import {visibleRelatedCards} from './relatedKnowledge';
declare const it:any,expect:any;
const base:any={id:'current',title:'same',statement:'text',tags:['tag'],sourceBookKeys:[],relatedCardIds:['linked'],updatedAt:1};
it('shows explicitly linked cards once, even with no ranking overlap',()=>{const linked={...base,id:'linked',title:'unrelated',statement:'other',tags:[]};const candidate={...base,id:'candidate'};const rows=visibleRelatedCards(base,[base,linked,candidate]);expect(rows.map(row=>row.candidate.id)).toEqual(['linked','candidate']);expect(new Set(rows.map(row=>row.candidate.id)).size).toBe(rows.length)});
