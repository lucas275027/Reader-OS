import React from 'react';
import { Button, Select } from '../primitives/Controls';
import { SettingsSection } from './SettingsFields';
import css from './SettingsWorkspace.module.css';
export function HighlightPreference({
  title,
  styles,
  value,
  color,
  colors,
  onStyle,
  onColor,
  preview
}: {
  title: string;
  styles: {
    value: string;
    label: string;
  }[];
  value: string;
  color: string;
  colors: string[];
  onStyle: (value: string) => void;
  onColor: (index: number) => void;
  preview: React.CSSProperties;
}) {
  return <SettingsSection title={title}><Select hideLabel label={title} value={value} onChange={onStyle} options={styles} /><div className={css.actions}>{colors.map((sample, index) => <Button key={sample} aria-label={`${title}颜色 ${index + 1}`} aria-pressed={sample === color} onClick={() => onColor(index)}><span className={css.swatch} style={{
          backgroundColor: sample
        }} />{sample === color ? '已选' : ''}</Button>)}</div><p><span style={preview}>Aa 阅读样式预览</span></p></SettingsSection>;
}
