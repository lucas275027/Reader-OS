import React from 'react';
import { ReaderUiRoot } from './ReaderUiRoot';
import { useAppearance } from './theme/AppearanceProvider';
import { Button, Field, Input, Textarea, Message } from './primitives/Controls';
import { Menu } from './overlays/Menu';
import { Dialog } from './overlays/Dialog';
function Content() {
  const {
    mode,
    setMode
  } = useAppearance();
  const [open, setOpen] = React.useState(false);
  const [result, setResult] = React.useState('');
  return <main style={{
    padding: 24,
    minHeight: '100vh',
    boxSizing: 'border-box',
    background: 'var(--ui-canvas)',
    color: 'var(--ui-text)'
  }}><h1>Reader OS · UI 基础验证</h1><p>独立主题、表单与任务弹层</p><div style={{
      display: 'flex',
      gap: 12,
      flexWrap: 'wrap'
    }}><Button onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}>切换 {mode === 'light' ? 'Dark' : 'Light'}</Button><Menu trigger={<Button>图书操作</Button>} actions={[{
        id: 'read',
        label: '继续阅读',
        group: 'read',
        onSelect: () => setResult('阅读命令已选择')
      }, {
        id: 'favorite',
        label: '添加到收藏',
        group: 'organize',
        onSelect: () => setResult('收藏命令已选择')
      }, {
        id: 'export',
        label: '导出…',
        group: 'file',
        onSelect: () => setOpen(true)
      }, {
        id: 'disabled',
        label: '当前平台不可用',
        disabled: true,
        onSelect: () => {}
      }, {
        id: 'delete',
        label: '移入回收站',
        group: 'danger',
        danger: true,
        onSelect: () => setResult('此页不写入真实数据')
      }]} /><Button onClick={() => setOpen(true)}>编辑批注</Button></div><Message>{result}</Message><Dialog open={open} label="批注编辑" onClose={() => setOpen(false)} footer={<><Button onClick={() => setOpen(false)}>取消</Button><Button variant="solid" tone="accent" onClick={() => {
        setResult('验证完成');
        setOpen(false);
      }}>保存</Button></>}><div style={{
        display: 'grid',
        gap: 20
      }}><blockquote style={{
          margin: 0,
          borderInlineStart: '3px solid var(--ui-accent)',
          paddingInlineStart: 16,
          color: 'var(--ui-secondary)'
        }}>在这里检查长文本、输入状态、焦点与底部操作。</blockquote><Field label="我的想法"><Textarea rows={6} placeholder="写下你的想法" /></Field><Field label="标签"><Input placeholder="输入标签" /></Field></div></Dialog></main>;
}
export default function Qualification() {
  return <ReaderUiRoot><Content /></ReaderUiRoot>;
}
