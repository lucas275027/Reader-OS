import React from 'react';
import {Select,Message} from '../primitives/Controls';
import {CoverMotionPreference,setCoverMotionPreference,useCoverMotionPreference} from '../motion/coverMotionPreference';
import css from './SettingsWorkspace.module.css';
export function CoverMotionControl() {
 const value=useCoverMotionPreference();
 const [error,setError]=React.useState('');
 return <><Select label="书籍动态效果" value={value} onChange={next=>{
  try{setCoverMotionPreference(next as CoverMotionPreference);setError('');}
  catch{setError('设置未能保存，请重试。');}
 }} options={[{value:'system',label:'跟随系统'},{value:'on',label:'始终开启'},{value:'off',label:'关闭'}]}/><p className={css.help}>控制书封的轻微放大与悬浮及进入阅读、返回书架时的轻量过渡。“始终开启”可仅为 Reader OS 开启完整动效；触屏不使用悬停效果。</p>{error&&<Message error>{error}</Message>}</>;
}
