import React from 'react';
import FontSetting from '../../containers/settings/fontSetting';
import BackgroundSetting from '../../containers/settings/backgroundSetting';
import ChapterSetting from '../../containers/settings/chapterSetting';
import TextSetting from '../../containers/settings/textSetting';
import css from './AppearancePanel.module.css';
export function ReadingResources(){
 const [assets,setAssets]=React.useState(false),[text,setText]=React.useState(false);
 const resources=React.useRef<HTMLDivElement>(null);
 React.useEffect(()=>{let frame=0;const open=(event:Event)=>{const kind=(event as CustomEvent).detail==='text'?'text':'fonts';if(kind==='text')setText(true);else setAssets(true);cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>resources.current?.querySelector(`[data-reader-resource="${kind}"]`)?.scrollIntoView?.({block:'nearest'}));};window.addEventListener('reader-open-resources',open);return()=>{window.removeEventListener('reader-open-resources',open);cancelAnimationFrame(frame);};},[]);
 return <div ref={resources}><details data-reader-resource="fonts" open={assets} className={css.advancedOptions} onToggle={e=>setAssets(e.currentTarget.open)}><summary>字体与背景资源</summary>{assets&&<div><FontSetting/><BackgroundSetting/></div>}</details><details data-reader-resource="text" open={text} className={css.advancedOptions} onToggle={e=>setText(e.currentTarget.open)}><summary>文本处理与章节解析</summary>{text&&<div><TextSetting/><ChapterSetting/></div>}</details></div>;
}
