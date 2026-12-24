import React from 'react';
import { Button } from '../primitives/Controls';
import type { BookCommand } from '../adapters/libraryCommands';
export function BookToolsPanel({
  busy,
  pdf,
  canLocate,
  onCommand
}: {
  busy: boolean;
  pdf: boolean;
  canLocate: boolean;
  onCommand: (id: BookCommand) => void;
}) {
  return <div style={{
    display: 'grid',
    gap: 12
  }}><Button disabled={busy} onClick={() => onCommand('copy-link')}>复制图书链接</Button>{canLocate && <Button disabled={busy} onClick={() => onCommand('locate')}>在文件夹中显示</Button>}<h3>离线与缓存</h3><p style={{
      color: 'var(--ui-secondary)'
    }}>预缓存用于加快后续打开；PDF 沿用原阅读引擎，不提供此项。</p><Button disabled={busy || pdf} onClick={() => onCommand('pre-cache')}>生成预缓存</Button><Button disabled={busy} onClick={() => onCommand('delete-cache')}>删除预缓存</Button></div>;
}
