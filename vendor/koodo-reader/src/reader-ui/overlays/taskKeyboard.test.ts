import {isTaskNavigationKey} from './taskKeyboard';
declare const it:any,expect:any;
it('keeps task keyboard navigation away from the reading engine without consuming Escape or shortcuts',()=>{
 for(const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' ','Enter'])expect(isTaskNavigationKey({key})).toBe(true);
 expect(isTaskNavigationKey({key:'Escape'})).toBe(false);expect(isTaskNavigationKey({key:'ArrowRight',ctrlKey:true})).toBe(false);expect(isTaskNavigationKey({key:'f',ctrlKey:true})).toBe(false);
});
