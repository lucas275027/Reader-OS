import React from 'react';
import { Button, Field, Select } from '../primitives/Controls';
import type { BookCommandPayload, ExportKind, ExportFormat } from '../adapters/libraryCommands';
export function BookExportPanel({
  busy,
  onExport,
  kinds
}: {
  busy: boolean;
  kinds?: ExportKind[];
  onExport: (payload: BookCommandPayload) => void;
}) {
  const [kind, setKind] = React.useState<ExportKind>('original');
  const [format, setFormat] = React.useState<ExportFormat>('md');
  const needsFormat = kind === 'notes' || kind === 'highlights';
  return <div style={{
    display: 'grid',
    gap: 20
  }}><Field label="导出内容"><Select hideLabel label="导出内容" value={kind} onChange={value => setKind((value as ExportKind))} options={[{
        value: 'original',
        label: '原始图书文件'
      }, {
        value: 'cover',
        label: '图书封面'
      }, {
        value: 'notes',
        label: '笔记'
      }, {
        value: 'highlights',
        label: '摘录'
      }, {
        value: 'dictionary',
        label: '词典查询历史'
      }].filter(option => !kinds || kinds.includes((option.value as ExportKind)))} /></Field>{needsFormat && <Field label="文件格式"><Select hideLabel label="文件格式" value={format} onChange={value => setFormat((value as ExportFormat))} options={['md', 'txt', 'csv', 'html', 'pdf'].map(value => ({
        value,
        label: value === 'md' ? 'Markdown' : value.toUpperCase()
      }))} /></Field>}<Button tone="accent" variant="solid" disabled={busy} onClick={() => onExport({
      kind,
      format: needsFormat ? format : undefined
    })}>{busy ? '正在导出…' : '导出'}</Button></div>;
}
