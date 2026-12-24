import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import MoreSetting from '../../containers/settings/moreSetting/component';
import { clearProtection, verifyPassword } from '../../utils/reader/protectionUtil';
declare const it: any, expect: any, jest: any;
jest.mock('../../assets/lib/kookit-extra-browser.min', () => ({
  TokenService: {
    getToken: async () => 'password'
  }
}));
jest.mock('../../utils/reader/protectionUtil', () => {
  const m = require('@jest/globals').jest;
  return {
    clearProtection: m.fn(async () => {}),
    verifyPassword: m.fn(),
    getBiometricCapability: async () => ({
      available: false
    }),
    getBiometricErrorMessage: () => '',
    promptBiometricAuth: m.fn(),
    setProtectionBiometric: m.fn(),
    verifyPin: m.fn(),
    setProtectionPassword: m.fn(),
    setProtectionPin: m.fn()
  };
});
jest.mock('../../i18n', () => ({
  __esModule: true,
  default: {
    t: (s: string) => s
  }
}));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    error: () => {},
    success: () => {}
  }
}));
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    open,
    children,
    footer,
    label
  }: any) => open ? <section aria-label={label}>{children}{footer}</section> : null
}));
jest.mock('./SettingsFields', () => ({
  SettingsToggle: ({
    label,
    checked,
    readOnly,
    onChange
  }: any) => <button aria-checked={checked} disabled={readOnly} onClick={() => {
    void onChange(!checked);
  }}>{label}</button>
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    tone,
    variant,
    ...p
  }: any) => <button {...p} />,
  Input: (p: any) => <input {...p} />,
  Field: ({
    children
  }: any) => <label>{children}</label>,
  Select: () => null,
  Message: ({
    children
  }: any) => <p>{children}</p>
}));
it('never clears protection on cancel or incorrect password and requires verification before clearing', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host);
  document.body.append(host);
  await act(async () => root.render(<MoreSetting {...({
    t: (s: string) => s
  } as any)} />));
  const click = async (text: string) => act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === text)!));
  await click('Enable software protection');
  await click('取消');
  expect(clearProtection).not.toHaveBeenCalled();
  (verifyPassword as any).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const confirm = async () => {
    await click('Enable software protection');
    const input = host.querySelector('input')!;
    act(() => {
      input.value = 'synthetic-test-only';
      Simulate.change(input);
    });
    await click('确认');
  };
  await confirm();
  expect(clearProtection).not.toHaveBeenCalled();
  expect(host.querySelector('button')?.getAttribute('aria-checked')).toBe('true');
  await confirm();
  expect(verifyPassword).toHaveBeenCalledTimes(2);
  expect(clearProtection).toHaveBeenCalledTimes(1);
  expect(host.querySelector('button')?.getAttribute('aria-checked')).toBe('false');
  act(() => root.unmount());
  host.remove();
});
