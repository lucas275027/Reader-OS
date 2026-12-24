import React from 'react';
import { SortDialogProps } from './interface';
import { ConfigService } from '../../../assets/lib/kookit-extra-browser.min';
import { Dialog } from '../../../reader-ui/overlays/Dialog';
import { Button, Select, Message } from '../../../reader-ui/primitives/Controls';
import css from '../../../reader-ui/library/LibraryTasks.module.css';
export default function SortDialog(p: SortDialogProps) {
  const note = p.mode === 'note' || p.mode === 'highlight',
    initial = note ? p.noteSortCode : p.bookSortCode;
  const options = note ? ['创建时间', '阅读进度'] : ['最近阅读', '书名', '导入时间', '阅读时长', '作者', '阅读进度', '文件大小'];
  const [sort, setSort] = React.useState(String(initial.sort >= 1 && initial.sort <= options.length ? initial.sort : 1)),
    [order, setOrder] = React.useState(initial.order === 1 ? '1' : '2'),
    [error, setError] = React.useState(''),
    [busy, setBusy] = React.useState(false);
  const close = () => {
    if (!busy) p.handleSortDisplay(false);
  };
  return <Dialog open label={note ? '排列摘录与笔记' : '排列图书'} onClose={close} footer={<><Button disabled={busy} onClick={close}>取消</Button><Button disabled={busy} variant="solid" tone="accent" onClick={async () => {
      setBusy(true);
      setError('');
      try {
        const next = {
          ...initial,
          sort: Number(sort),
          order: Number(order)
        };
        ConfigService.setReaderConfig(note ? 'noteSortCode' : 'bookSortCode', JSON.stringify(next));
        if (note) {
          p.handleNoteSortCode(next);
          await p.handleFetchNotes();
        } else {
          p.handleBookSortCode(next);
          await p.handleFetchBooks();
        }
        p.handleSortDisplay(false);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : '保存排序失败，请重试');
      } finally {
        setBusy(false);
      }
    }}>应用排序</Button></>}><div className={css.form}><Select label="排列依据" value={sort} onChange={setSort} options={options.map((label, index) => ({
        value: String(index + 1),
        label
      }))} /><Select label="排列顺序" value={order} onChange={setOrder} options={[{
        value: '1',
        label: '升序'
      }, {
        value: '2',
        label: '降序'
      }]} />{error && <Message error>{error}</Message>}</div></Dialog>;
}
