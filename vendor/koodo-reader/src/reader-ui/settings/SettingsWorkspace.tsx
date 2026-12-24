import React from 'react';
import { Dialog } from '../overlays/Dialog';
import { Button, Select } from '../primitives/Controls';
import css from './SettingsWorkspace.module.css';
export function SettingsWorkspace({
  sections,
  active,
  onActive,
  onClose
}: {
  sections: {
    id: string;
    label: string;
    content: React.ReactNode;
  }[];
  active: string;
  onActive: (id: string) => void;
  onClose: () => void;
}) {
  const section = sections.find(s => s.id === active) || sections[0],
    content = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    content.current?.scrollTo?.(0, 0);
  }, [section.id]);
  return <Dialog open label="Reader OS 设置" description="阅读偏好与书库行为会保存在 Reader OS 中。" onClose={onClose}><div className={css.workspace}><nav className={css.navigation} aria-label="设置分类">{sections.map(s => <Button key={s.id} variant={s.id === section.id ? 'soft' : 'ghost'} aria-current={s.id === section.id ? 'page' : undefined} onClick={() => onActive(s.id)}>{s.label}</Button>)}</nav><div className={css.compactNavigation}><Select label="设置分类" value={section.id} onChange={onActive} options={sections.map(s => ({
          value: s.id,
          label: s.label
        }))} /></div><div className={css.content} ref={content} key={section.id}><h2>{section.label}</h2>{section.content}</div></div></Dialog>;
}
