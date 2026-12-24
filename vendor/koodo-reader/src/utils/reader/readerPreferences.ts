import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { setReaderAppearance, getReaderAppearance } from '../../pages/manager/readerAppearance';
import { setCoverMotionPreference } from '../../reader-ui/motion/coverMotionPreference';
// This bridge deliberately exposes preferences only, never storage or credentials.
const flags = ['isOpenBook','isPrecacheBook','isExportOriginalName','isUseOriginalName','isDisableTrashBin','isDeleteShelfBook','isHideShelfBook','isDisablePDFCover','isDisableCrop','isShowShelfBookCount','isDisableAI','isManualScroll'];
const choices:Record<string,string[]> = {lang:['zhCN','zhTW','en'],searchEngine:['google','baidu','bing','duckduckgo']};
export function readPreferences():Record<string,string> {
 const value:Record<string,string>={};
 [...flags,...Object.keys(choices),'startupShelf'].forEach(key=>value[key]=ConfigService.getReaderConfig(key)||'');
 value.appearance=getReaderAppearance();
 value.coverMotion=localStorage.getItem('reader-os:cover-motion')||'system';
 return value;
}
export function updatePreferences(patch:Record<string,unknown>) {
 // Validate the whole patch before any writes, preserving all unrelated legacy keys.
 for(const [key,value] of Object.entries(patch)) {
  if(typeof value!=='string'||value.length>300||!((flags.includes(key)&&['yes','no'].includes(value))||(choices[key]?.includes(value))||(key==='startupShelf')||(key==='appearance'&&['light','dark'].includes(value))||(key==='coverMotion'&&['system','on','off'].includes(value))))throw Error('不支持的偏好设置');
 }
 for(const [key,value] of Object.entries(patch) as [string,string][]) {
  if(key==='appearance')setReaderAppearance(value as 'light'|'dark');
  else if(key==='coverMotion')setCoverMotionPreference(value as 'system'|'on'|'off');
  else ConfigService.setReaderConfig(key,value);
 }
 window.dispatchEvent(new Event('reader-preferences-change'));
 return readPreferences();
}
export function handlePreferenceRequest(event:MessageEvent,parent:MessageEventSource|null) {
 const data=event.data;
 if(event.source!==parent||!data||data.type!=='reader-center:preferences'||typeof data.requestId!=='string'||data.requestId.length>100)return false;
 try {
  if(data.patch&&(typeof data.patch!=='object'||Array.isArray(data.patch)))throw Error('偏好设置无效');
  const values=data.patch?updatePreferences(data.patch):readPreferences();
  window.parent.postMessage({type:'reader-center:preferences-result',requestId:data.requestId,values},'*');
 }catch(error){window.parent.postMessage({type:'reader-center:preferences-result',requestId:data.requestId,error:error instanceof Error?error.message:'设置未能保存'},'*');}
 return true;
}
