import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { CloudImportPanel } from './CloudImportPanel';
declare const it: any, expect: any, jest: any;
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    children,
    footer
  }: any) => <section>{children}{footer}</section>
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    tone,
    variant,
    ...props
  }: any) => <button {...props} />,
  Message: ({
    children
  }: any) => <p>{children}</p>
}));
it('retains selected cloud files after failure and re-enables retry without closing', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    close = jest.fn(),
    job = jest.fn().mockRejectedValueOnce(Error('network denied')).mockResolvedValueOnce(undefined);
  document.body.append(host);
  const file = {
    name: 'Example.epub',
    path: '/Example.epub',
    size: 1024,
    type: 'file',
    modified: ''
  };
  act(() => root.render(<CloudImportPanel drive="webdav" path="" sources={[{
    value: 'webdav',
    label: 'WebDAV'
  }]} files={[file]} selected={[file]} loading={false} onClose={close} onSource={() => {}} onOpen={() => {}} onFolder={() => {}} onToggle={() => {}} onBack={() => {}} onRetry={() => {}} onImport={job} />));
  const submit = () => [...host.querySelectorAll('button')].find(b => b.textContent === '导入所选 · 1')!;
  await act(async () => Simulate.click(submit()));
  expect(host.textContent).toContain('network denied');
  expect(submit().disabled).toBe(false);
  expect(close).not.toHaveBeenCalled();
  await act(async () => Simulate.click(submit()));
  expect(job).toHaveBeenCalledTimes(2);
  expect(host.textContent).not.toContain('network denied');
  act(() => root.unmount());
  host.remove();
});
