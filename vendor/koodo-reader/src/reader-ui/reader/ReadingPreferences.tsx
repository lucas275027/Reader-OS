import React from 'react';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
import {SettingsToggle,SettingsSection} from '../settings/SettingsFields';
import {Message} from '../primitives/Controls';
export function ReadingPreferences({onApply}:{onApply:()=>void|Promise<unknown>}) {
 const [revision,refresh]=React.useState(0),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const flag=(key:string,label:string,inverse=false,apply=false)=><SettingsToggle key={key} label={label} checked={(ConfigService.getReaderConfig(key)==='yes')!==inverse} readOnly={busy} onChange={async next=>{
  setError('');ConfigService.setReaderConfig(key,(next!==inverse)?'yes':'no');refresh(revision+1);
  if(apply){setBusy(true);try{await onApply();}catch{setError('设置已保留，重新打开图书后生效。');}finally{setBusy(false);}}
 }}/>;
 return <><SettingsSection title="选择与批注">{flag('isDisablePopup','选中文字时显示工具栏',true)}</SettingsSection><SettingsSection title="连续阅读">{flag('isDisableAutoScroll','滚动到章末时继续下一章',true,true)}</SettingsSection><SettingsSection title="使用原书样式">{flag('isOverwriteText','使用原书字体与文字样式',true,true)}{flag('isOverwriteBackground','使用原书背景',true,true)}{flag('isOverwriteLink','使用原书链接样式',true,true)}</SettingsSection>{error&&<Message error>{error}</Message>}</>;
}
