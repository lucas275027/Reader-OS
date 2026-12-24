import React from 'react';
import { Dialog } from '../overlays/Dialog';
import { Button, Message } from '../primitives/Controls';
import { RemovalPlan, executeRemovalPlan } from '../adapters/removalCommands';
import { bookRemovalServices } from '../adapters/bookRemovalServices';
export function BookRemovalPanel({
  plan,
  onClose,
  onChanged
}: {
  plan: RemovalPlan;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState('');
  const permanent = plan.kind === 'purge',
    label = permanent ? '永久删除图书' : plan.kind === 'shelf' ? '从书架移除' : '移到回收站';
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await executeRemovalPlan(plan, bookRemovalServices);
      onChanged();
      onClose();
    } catch (reason) {
      onChanged();
      setError((reason instanceof Error ? reason.message : '操作失败') + '。部分图书可能已处理，请检查列表后重试。');
    } finally {
      setBusy(false);
    }
  };
  return <Dialog open label={label} description={`本次处理 ${plan.keys.length} 本图书`} onClose={() => {
    if (!busy) onClose();
  }} footer={<><Button disabled={busy} onClick={onClose}>取消</Button><Button variant="solid" tone={permanent ? 'danger' : 'accent'} disabled={busy} onClick={submit}>{busy ? '正在处理…' : label}</Button></>}><p>{permanent ? '图书文件、批注与书签将永久删除，无法从回收站恢复。若已开启“删除原文件”，也会删除关联的本地原文件。保留在 Vault 中的原书不会被自动重新加回书架。' : plan.kind === 'shelf' ? `仅从“${plan.shelf}”移除，图书和阅读记录将保留。` : '图书及其阅读记录会保留，可随时从回收站恢复。'}</p>{error && <Message error>{error}</Message>}</Dialog>;
}
