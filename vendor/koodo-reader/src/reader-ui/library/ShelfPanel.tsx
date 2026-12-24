import React from 'react';
import { Dialog } from '../overlays/Dialog';
import { Button, Input, Select, Field, Message } from '../primitives/Controls';
import { createShelfCommands } from '../adapters/shelfCommands';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import css from './LibraryTasks.module.css';
export function ShelfPanel({
  bookKeys,
  from,
  onClose,
  onSaved
}: {
  bookKeys: string[];
  from?: string;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const commands = React.useMemo(() => createShelfCommands(ConfigService), []),
    names = commands.list();
  const [target, setTarget] = React.useState('__new'),
    [name, setName] = React.useState(''),
    [action, setAction] = React.useState('copy'),
    [error, setError] = React.useState('');
  const save = () => {
    setError('');
    try {
      const title = target === '__new' ? name.trim() : target.slice(6);
      commands.add({
        target: title,
        bookKeys,
        from,
        move: action === 'move',
        create: target === '__new'
      });
      onSaved(title);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '添加书架失败，请重试');
    }
  };
  return <Dialog open label="添加到书架" description={`已选择 ${bookKeys.length} 本图书`} onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button variant="solid" tone="accent" onClick={save}>添加到书架</Button></>}><div className={css.form}>{from && <Select label="添加方式" value={action} onChange={setAction} options={[{
        value: 'copy',
        label: '保留在原书架'
      }, {
        value: 'move',
        label: '移动到目标书架'
      }]} />}<Select label="目标书架" value={target} onChange={setTarget} options={[{
        value: '__new',
        label: '新建书架'
      }, ...names.map(value => ({
        value: 'shelf:' + value,
        label: value
      }))]} />{target === '__new' && <Field label="新书架名称"><Input autoFocus value={name} onChange={e => setName(e.currentTarget.value)} onKeyDown={e => {
          if (e.key === 'Enter') save();
        }} /></Field>}{error && <Message error>{error}</Message>}</div></Dialog>;
}
export function ShelfManager({
  onClose,
  onOpen,
  onRenamed,
  onRemoved
}: {
  onClose: () => void;
  onOpen: (name: string) => void;
  onRenamed?: (from: string, to: string) => void;
  onRemoved?: (name: string) => void;
}) {
  const commands = React.useMemo(() => createShelfCommands(ConfigService), []),
    [revision, refresh] = React.useState(0),
    [error, setError] = React.useState(''),
    [newName, setNewName] = React.useState(''),
    [editing, setEditing] = React.useState<string | null>(null),
    [renamed, setRenamed] = React.useState(''),
    [removing, setRemoving] = React.useState<string | null>(null);
  const renameTrigger = React.useRef<HTMLElement>(null),
    createTrigger = React.useRef<HTMLElement>(null),
    renameInput = React.useRef<HTMLInputElement>(null);
  const [focusName, setFocusName] = React.useState('');
  const names = React.useMemo(() => commands.list(), [commands, revision]),
    map = ConfigService.getAllMapConfig('shelfList') || {};
  const run = (job: () => void) => {
    setError('');
    try {
      job();
      refresh(old => old + 1);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '书架操作失败');
      return false;
    }
  };
  const move = (index: number, offset: number) => {
    const next = [...names],
      target = index + offset;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    run(() => commands.reorder(next));
  };
  return <><Dialog open label="管理书架" description="整理书架名称和顺序。删除书架会保留图书。" onClose={onClose}><div className={css.form}><Field label="新建书架"><Input value={newName} onChange={e => setNewName(e.currentTarget.value)} /></Field><Button ref={createTrigger} onClick={() => {
          if (run(() => commands.create(newName))) setNewName('');
        }}>创建书架</Button>{error && <Message error>{error}</Message>}{!names.length && <Message>还没有书架。</Message>}{names.map((name, index) => <div className={css.shelfRow} key={name}><strong>{name} · {(map[name] || []).length} 本</strong><div className={css.shelfActions}><Button onClick={() => onOpen(name)}>打开</Button><Button disabled={index === 0} aria-label={`上移书架：${name}`} onClick={() => move(index, -1)}>上移</Button><Button disabled={index === names.length - 1} aria-label={`下移书架：${name}`} onClick={() => move(index, 1)}>下移</Button><Button ref={name === focusName ? renameTrigger : undefined} onClick={event => {
              (renameTrigger as React.MutableRefObject<HTMLElement | null>).current = event.currentTarget;
              setFocusName(name);
              setEditing(name);
              setRenamed(name);
            }}>重命名</Button><Button tone="danger" onClick={() => setRemoving(name)}>删除书架</Button></div></div>)}</div></Dialog><Dialog triggerRef={renameTrigger} initialFocus={renameInput} open={editing !== null} label="重命名书架" onClose={() => setEditing(null)} footer={<><Button onClick={() => setEditing(null)}>取消</Button><Button variant="solid" tone="accent" onClick={() => {
        if (editing && run(() => commands.rename(editing, renamed))) {
          setFocusName(renamed.trim());
          onRenamed?.(editing, renamed.trim());
          setEditing(null);
        }
      }}>保存名称</Button></>}><Field label="书架名称"><Input ref={renameInput} value={renamed} onChange={e => setRenamed(e.currentTarget.value)} /></Field>{error && <Message error>{error}</Message>}</Dialog><Dialog triggerRef={createTrigger} open={removing !== null} label="删除这个书架？" onClose={() => setRemoving(null)} footer={<><Button onClick={() => setRemoving(null)}>保留书架</Button><Button tone="danger" variant="solid" onClick={() => {
        if (removing && run(() => commands.remove(removing))) {
          onRemoved?.(removing);
          setRemoving(null);
        }
      }}>删除书架</Button></>}>“{removing}”中的图书和阅读记录将保留。</Dialog></>;
}
