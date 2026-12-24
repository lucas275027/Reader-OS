import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { BookRemovalPanel } from './BookRemovalPanel';
import { bookRemovalServices } from '../adapters/bookRemovalServices';
declare const it: any, expect: any, jest: any;
jest.mock('../adapters/bookRemovalServices', () => {
  const mockJest = require('@jest/globals').jest;
  return {
    bookRemovalServices: {
      purge: mockJest.fn(),
      trash: mockJest.fn(),
      removeFromShelf: mockJest.fn()
    }
  };
});
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    children,
    footer,
    label
  }: any) => <section aria-label={label}>{children}{footer}</section>
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    tone,
    variant,
    ...props
  }: any) => <button {...props} />,
  Message: ({
    children
  }: any) => <p role="alert">{children}</p>
}));
it('keeps the task open on failure and only closes after a successful retry', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    close = jest.fn(),
    changed = jest.fn();
  document.body.append(host);
  (bookRemovalServices.purge as any).mockRejectedValueOnce(Error('disk denied')).mockResolvedValueOnce(undefined);
  act(() => root.render(<BookRemovalPanel plan={{
    kind: 'purge',
    keys: ['a']
  }} onClose={close} onChanged={changed} />));
  const click = () => act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === '永久删除图书')!));
  await click();
  expect(close).not.toHaveBeenCalled();
  expect(host.textContent).toContain('disk denied');
  expect(changed).toHaveBeenCalledTimes(1);
  await click();
  expect(close).toHaveBeenCalledTimes(1);
  expect(changed).toHaveBeenCalledTimes(2);
  act(() => root.unmount());
  host.remove();
});
