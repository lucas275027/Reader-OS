import React from 'react';
import { Menu, MenuAction } from '../overlays/Menu';
import { Dialog } from '../overlays/Dialog';
import { Message } from '../primitives/Controls';
import { BookExportPanel } from './BookExportPanel';
import { BookToolsPanel } from './BookToolsPanel';
import { BookCommand, BookCommandPayload } from '../adapters/libraryCommands';
interface Props {
  trigger: React.ReactElement;
  bookKey: string;
  bookName: string;
  favorite: boolean;
  pinned: boolean;
  trash: boolean;
  format: string;
  canLocate: boolean;
  onDetails?: (trigger: HTMLElement | null) => void;
  execute: (id: BookCommand, payload?: BookCommandPayload) => Promise<void>;
}
export function BookActions({
  trigger,
  bookKey,
  bookName,
  favorite,
  pinned,
  trash,
  format,
  canLocate,
  execute,
  onDetails
}: Props) {
  const [panel, setPanel] = React.useState<'export' | 'tools' | null>(null),
    [busy, setBusy] = React.useState(false),
    [message, setMessage] = React.useState('');
  const triggerRef = React.useRef<HTMLElement>(null);
  const lifecycle = React.useRef(0),
    running = React.useRef(false);
  React.useEffect(() => {
    lifecycle.current++;
    setPanel(null);
    setMessage('');
    setBusy(false);
    running.current = false;
    return () => {
      lifecycle.current++;
    };
  }, [bookKey]);
  const run = async (id: BookCommand, payload?: BookCommandPayload) => {
    if (running.current) return;
    running.current = true;
    const generation = lifecycle.current;
    setBusy(true);
    setMessage('');
    try {
      await execute(id, payload);
      if (generation === lifecycle.current && !['edit','shelf','select','delete','read'].includes(id)) setMessage('操作已完成');
    } catch (error) {
      if (generation === lifecycle.current) setMessage(error instanceof Error ? error.message : '操作失败，请重试');
    } finally {
      if (generation === lifecycle.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };
  const item = (id: BookCommand, label: string, group: string, danger = false): MenuAction => ({
    id,
    label,
    group,
    danger,
    disabled: busy,
    onSelect: () => {
      void run(id);
    }
  });
  const exportAction:MenuAction={id:'export-panel',label:'导出…',disabled:busy,onSelect:()=>{setMessage('');setPanel('export');}};
  const toolsAction:MenuAction={id:'tools-panel',label:'文件与离线工具…',disabled:busy,onSelect:()=>{setMessage('');setPanel('tools');}};
  const actions:MenuAction[]=trash?[item('restore','恢复图书','restore')]:[
    item('read','打开阅读','read'),
    {...item('details','图书详情','read'),onSelect:()=>{if(onDetails)onDetails(triggerRef.current);else void run('details');}},
    item('favorite',favorite?'取消收藏':'添加到收藏','organize'),
    {id:'organize',label:'整理图书',group:'organize',disabled:busy,children:[item('shelf','加入书架…','organize'),item('pin',pinned?'取消置顶':'置顶图书','organize'),item('select','进入多选','organize'),item('edit','编辑图书信息…','organize')]},
    {id:'status',label:'阅读状态',group:'organize',disabled:busy,children:[item('read-finished','标为已读','status'),item('read-unread','标为未读','status')]},
    {id:'files',label:'文件工具',group:'files',disabled:busy,children:[exportAction,toolsAction]},
    item('delete','移入回收站…','danger',true)
  ];
  return <><Menu trigger={trigger} triggerRef={triggerRef} actions={actions} />{message && !panel && <Message error={message !== '操作已完成'}>{message}</Message>}<Dialog open={!!panel} label={panel === 'export' ? '导出图书内容' : '文件与离线工具'} description={bookName} triggerRef={triggerRef} onClose={() => {
      if (!busy) setPanel(null);
    }}>{panel === 'export' ? <BookExportPanel busy={busy} onExport={payload => {
        void run('export', payload);
      }} /> : <BookToolsPanel busy={busy} pdf={format === 'PDF'} canLocate={canLocate} onCommand={id => {
        void run(id);
      }} />}{message && <Message error={message !== '操作已完成'}>{message}</Message>}</Dialog></>;
}
