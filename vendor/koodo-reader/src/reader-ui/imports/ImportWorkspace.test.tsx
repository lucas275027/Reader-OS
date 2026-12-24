import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { ImportWorkspace } from './ImportWorkspace';
import { ImportTaskProvider, useImportTask } from './ImportTaskContext';
declare const it: any, expect: any, jest: any;
jest.mock('@flowstack-ui/brick', () => ({
  FileUpload: {}
}));
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    open,
    children,
    footer
  }: any) => open ? <section>{children}{footer}</section> : null
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    tone,
    variant,
    ...props
  }: any) => <button {...props} />,
  Input: (props: any) => <input {...props} />,
  Message: ({
    children
  }: any) => <p>{children}</p>,
  Field: ({
    children
  }: any) => <label>{children}</label>
}));
it('keeps a failed URL editable and only invokes follow-up sync after import succeeds', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    sync = jest.fn(async () => {}),
    url = jest.fn().mockRejectedValueOnce(Error('network denied')).mockResolvedValueOnce(undefined);
  document.body.append(host);
  function Probe() {
    const task = useImportTask();
    return <><button onClick={() => task.open('url')}>Open</button><ImportWorkspace native={false} accept=".epub" onFile={async () => {}} onUrl={url} onPickNative={async () => []} onAfterImport={sync} /></>;
  }
  act(() => root.render(<ImportTaskProvider><Probe /></ImportTaskProvider>));
  const click = async (text: string) => act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === text)!));
  await click('Open');
  act(() => {
    const input = host.querySelector('input')!;
    input.value = 'https://example.test/book.epub';
    Simulate.change(input);
  });
  await click('导入链接');
  expect(host.textContent).toContain('network denied');
  expect(host.querySelector('input')?.value).toBe('https://example.test/book.epub');
  expect(sync).not.toHaveBeenCalled();
  await click('导入链接');
  expect(sync).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('链接内容已处理');
  act(() => root.unmount());
  host.remove();
});
it('cancels an active download without clearing the URL or starting follow-up sync', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    sync = jest.fn();
  let signal: AbortSignal | undefined;
  const url = jest.fn((_url, s: AbortSignal) => new Promise((_resolve, reject) => {
    signal = s;
    s.addEventListener('abort', () => reject(Error('下载已取消')), {
      once: true
    });
  }));
  document.body.append(host);
  function Probe() {
    const task = useImportTask();
    return <><button onClick={() => task.open('url')}>Open</button><ImportWorkspace native={false} accept=".epub" onFile={async () => {}} onUrl={url} onPickNative={async () => []} onAfterImport={sync} /></>;
  }
  act(() => root.render(<ImportTaskProvider><Probe /></ImportTaskProvider>));
  const click = async (text: string) => act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === text)!));
  await click('Open');
  act(() => {
    const input = host.querySelector('input')!;
    input.value = 'https://example.test/book.epub';
    Simulate.change(input);
  });
  await click('导入链接');
  await click('取消下载');
  expect(signal?.aborted).toBe(true);
  expect(sync).not.toHaveBeenCalled();
  expect(host.querySelector('input')?.value).toBe('https://example.test/book.epub');
  expect(host.textContent).toContain('下载已取消');
  act(() => root.unmount());
  host.remove();
});
