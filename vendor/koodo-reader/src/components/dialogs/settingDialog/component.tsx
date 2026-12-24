import React from 'react';
import {openReaderCenterServiceSettings} from '../../../utils/reader/readerCenterHostBridge';
import {SettingInfoProps} from './interface';
// Compatibility entry for old commands: route to Obsidian, never mount a second settings UI.
export default function SettingDialog(p:SettingInfoProps) {
 React.useEffect(()=>{p.handleSetting(false);openReaderCenterServiceSettings('general');},[]);
 return null;
}
