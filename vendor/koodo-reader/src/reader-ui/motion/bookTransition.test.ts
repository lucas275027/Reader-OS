import {transitionBook} from './bookTransition';
import {animate} from 'motion/mini';
declare const jest:any,it:any,expect:any,beforeEach:any,afterEach:any;
jest.mock('motion/mini',()=>({animate:require('@jest/globals').jest.fn()}));
const motion=animate as any;
let media:any,context:any,rect:any;
let complete:(()=>void)|undefined,cancel:any;
beforeEach(()=>{
 media=window.matchMedia;context=HTMLCanvasElement.prototype.getContext;rect=HTMLElement.prototype.getBoundingClientRect;
 window.matchMedia=(()=>({matches:false,addEventListener:jest.fn(),removeEventListener:jest.fn()})) as any;
 HTMLCanvasElement.prototype.getContext=(()=>({drawImage:jest.fn()})) as any;
 HTMLElement.prototype.getBoundingClientRect=(()=>({left:20,top:20,width:120,height:180,bottom:200})) as any;
 cancel=jest.fn();motion.mockReset();motion.mockImplementation(()=>({cancel,then:(done:()=>void)=>{complete=done;}}));
});
afterEach(()=>{
 transitionBook('none','close',()=>{});document.body.innerHTML='';
 window.matchMedia=media;HTMLCanvasElement.prototype.getContext=context;HTMLElement.prototype.getBoundingClientRect=rect;
});
function cover(key:string){
 const node=document.createElement('div');node.dataset.readerBookKey=key;
 const image=document.createElement('img');Object.defineProperties(image,{complete:{value:true},naturalWidth:{value:240},naturalHeight:{value:360}});
 node.append(image);document.body.append(node);return node;
}
it('navigates synchronously without waiting for reader readiness and cleans after completion',()=>{
 const source=cover('immediate'),navigate=jest.fn(()=>source.remove());
 transitionBook('immediate','open',navigate);
 expect(navigate).toHaveBeenCalledTimes(1);
 expect(document.querySelector('[data-reader-cover-flight]')).not.toBeNull();
 complete?.();
 expect(document.querySelector('[data-reader-cover-flight]')).toBeNull();
 expect(document.documentElement.hasAttribute('data-reader-book-transition')).toBe(false);
});
it('cancels an interrupted effect and a stale completion cannot remove the new effect',()=>{
 cover('first');cover('second');const navigate=jest.fn();
 transitionBook('first','open',navigate);const stale=complete;
 transitionBook('second','open',navigate);expect(cancel).toHaveBeenCalledTimes(1);stale?.();
 expect(document.querySelectorAll('[data-reader-cover-flight]')).toHaveLength(1);
 expect(document.documentElement.getAttribute('data-reader-book-transition')).toBe('open');
 expect(navigate).toHaveBeenCalledTimes(2);
});
it('still navigates once when animation setup throws',()=>{
 cover('failure');motion.mockImplementation(()=>{throw Error('WAAPI unavailable')});const navigate=jest.fn();
 transitionBook('failure','open',navigate);expect(navigate).toHaveBeenCalledTimes(1);
 expect(document.querySelector('[data-reader-cover-flight]')).toBeNull();
 expect(document.documentElement.hasAttribute('data-reader-book-transition')).toBe(false);
});
it('skips animation for reduced motion and missing or undecoded covers',()=>{
 const source=cover('reduced');window.matchMedia=(()=>({matches:true})) as any;const navigate=jest.fn();
 transitionBook('reduced','open',navigate);
 window.matchMedia=(()=>({matches:false})) as any;source.remove();transitionBook('missing','open',navigate);
 expect(motion).not.toHaveBeenCalled();expect(navigate).toHaveBeenCalledTimes(2);
});
it('returns to the cached cover without depending on the old blob URL or a ready destination',()=>{
 const source=cover('return'),navigate=jest.fn(()=>source.remove());
 transitionBook('return','open',navigate);complete?.();
 transitionBook('return','close',navigate);
 expect(navigate).toHaveBeenCalledTimes(2);
 expect(document.querySelector('[data-reader-cover-flight]')?.getAttribute('data-reader-cover-flight')).toBe('close');
 complete?.();expect(document.querySelector('[data-reader-cover-flight]')).toBeNull();
});
it('preserves only the actual cover texture without inventing a blank paper face',()=>{
 cover('volume');const navigate=jest.fn();transitionBook('volume','open',navigate);
 const flight=document.querySelector('[data-reader-cover-flight]');
 expect(flight?.tagName).toBe('CANVAS');
 expect(flight?.querySelector('.reader-flight-paper')).toBeNull();
 expect(navigate).toHaveBeenCalledTimes(1);
});
it('honors explicit book motion opt-in under system reduction',()=>{
 localStorage.setItem('reader-os:cover-motion','on');
 try{cover('override');window.matchMedia=(()=>({matches:true,addEventListener:jest.fn(),removeEventListener:jest.fn()})) as any;
 transitionBook('override','open',jest.fn());expect(document.querySelector('[data-reader-cover-flight]')).not.toBeNull();
 }finally{localStorage.removeItem('reader-os:cover-motion');}
});
it('restores a late-mounted shelf scroll and keyboard focus even after flight completion',async()=>{
 const source=cover('late'),scroller=document.createElement('div');scroller.setAttribute('data-reader-library-scroll','');scroller.scrollTop=380;document.body.append(scroller);
 transitionBook('late','open',()=>{source.remove();scroller.remove();});complete?.();
 transitionBook('late','close',()=>{});complete?.();
 const destination=document.createElement('button'),target=document.createElement('div'),scroll=document.createElement('div');
 target.dataset.readerBookKey='late';destination.append(target);scroll.setAttribute('data-reader-library-scroll','');scroll.append(destination);document.body.append(scroll);
 await Promise.resolve();expect(scroll.scrollTop).toBe(380);expect(document.activeElement).toBe(destination);
});
it('begins the transition at the visible tilted cover instead of snapping to a flat pose',()=>{
 const source=cover('visible-pose'),tilt=document.createElement('div');tilt.className='reader-cover-tilt';tilt.style.transform='perspective(1600px) rotateY(3deg) scale(1.025)';
 tilt.append(source.querySelector('img')!);source.append(tilt);
 transitionBook('visible-pose','open',jest.fn());
 expect(motion.mock.calls[motion.mock.calls.length-1][1].transform[0]).toBe(tilt.style.transform);
});
