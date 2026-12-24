import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { SettingsToggle } from './SettingsFields';
declare const it: any, expect: any, jest: any;
jest.mock('@flowstack-ui/brick', () => ({
  Switch: {
    Root: ({
      checked,
      onCheckedChange,
      readOnly,
      children,
      ...props
    }: any) => <button {...props} role="switch" aria-checked={checked} onClick={() => {
      if (!readOnly) onCheckedChange(!checked);
    }}>{children}</button>,
    Thumb: () => null
  }
}));
jest.mock('../primitives/Controls', () => ({
  Message: ({
    children
  }: any) => <p role="alert">{children}</p>
}));
it('keeps persisted state visible and shows an asynchronous failure with retry', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    change = jest.fn(async () => {
      throw Error('quota exceeded');
    });
  document.body.append(host);
  act(() => root.render(<SettingsToggle label="设置项" checked={false} onChange={change} />));
  await act(async () => Simulate.click(host.querySelector('button')!));
  expect(host.querySelector('button')?.getAttribute('aria-checked')).toBe('false');
  expect(host.textContent).toContain('quota exceeded');
  await act(async () => Simulate.click(host.querySelector('button')!));
  expect(change).toHaveBeenCalledTimes(2);
  act(() => root.unmount());
  host.remove();
});
it('does not permit changes while the original protection state is still loading', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    change = jest.fn();
  document.body.append(host);
  act(() => root.render(<SettingsToggle label="保护设置" checked={false} readOnly onChange={change} />));
  await act(async () => Simulate.click(host.querySelector('button')!));
  expect(change).not.toHaveBeenCalled();
  act(() => root.unmount());
  host.remove();
});
