import React from 'react';
import { Dialog } from '../overlays/Dialog';
import { Button, Message } from '../primitives/Controls';
import css from './SettingsWorkspace.module.css';
export function SettingsFormDialog({
  label,
  children,
  onClose,
  onSave
}: {
  label: string;
  children: React.ReactNode;
  onClose: () => void;
  onSave: () => void;
}) {
  const [error, setError] = React.useState('');
  return <Dialog open label={label} onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button variant="solid" tone="accent" onClick={() => {
      setError('');
      try {
        onSave();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : '保存失败，请重试');
      }
    }}>保存</Button></>}><div className={css.fields}>{children}{error && <Message error>{error}</Message>}</div></Dialog>;
}
