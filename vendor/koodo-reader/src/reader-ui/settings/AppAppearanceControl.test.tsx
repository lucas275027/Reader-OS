import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AppAppearanceControl } from './AppAppearanceControl';
import { AppearanceProvider } from '../theme/AppearanceProvider';
declare const jest: any, it: any, expect: any;
jest.mock('@flowstack-ui/brick', () => {
  const React = require('react');
  return {
    ToggleGroup: {
      Root: ({
        children,
        onValueChange
      }: any) => <div>{React.Children.map(children, (child: any) => React.cloneElement(child, {
          onClick: () => onValueChange(child.props.value)
        }))}</div>,
      Item: ({
        value,
        ...props
      }: any) => <button {...props} />
    }
  };
});
it('settings appearance changes only the independent app preference, preserving manual paper and host skin', () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  const original = JSON.stringify({
    appSkin: 'night',
    readerCenterContentThemeMode: 'manual',
    readerCenterContentTheme: 'sepia'
  });
  localStorage.setItem('readerConfig', original);
  const host = document.createElement('div'),
    root = createRoot(host);
  document.body.append(host);
  act(() => root.render(<AppearanceProvider><AppAppearanceControl /></AppearanceProvider>));
  act(() => (Array.from(host.querySelectorAll('button')).find(e => e.textContent === 'Dark') as HTMLButtonElement).click());
  expect(localStorage.getItem('reader-os:appearance')).toBe('dark');
  expect(localStorage.getItem('readerConfig')).toBe(original);
  act(() => root.unmount());
  host.remove();
});
