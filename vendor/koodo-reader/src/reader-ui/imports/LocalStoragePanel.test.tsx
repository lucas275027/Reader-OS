import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import LocalFileDialog from '../../components/dialogs/localFileDialog/component';
import { LocalFileManager, exportToLocalFile } from '../../utils/file/localFile';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
declare const it: any, expect: any, jest: any;
jest.mock('../../assets/lib/kookit-extra-browser.min', () => {
  const m = require('@jest/globals').jest;
  return {
    ConfigService: {
      setItem: m.fn()
    }
  };
});
jest.mock('../../utils/file/localFile', () => {
  const m = require('@jest/globals').jest;
  return {
    LocalFileManager: {
      getPermissionStatus: async () => ({
        needsReauthorization: false
      }),
      isSupported: () => true,
      requestDirectoryAccess: m.fn(),
      listFiles: async () => []
    },
    exportToLocalFile: m.fn()
  };
});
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
it('does not enable local storage after a canceled picker or failed initial export', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    refresh = jest.fn(),
    push = jest.fn();
  document.body.append(host);
  (LocalFileManager.requestDirectoryAccess as any).mockResolvedValueOnce(null).mockResolvedValueOnce({
    name: 'Synthetic directory'
  });
  (exportToLocalFile as any).mockRejectedValueOnce(Error('disk denied'));
  await act(async () => root.render(<LocalFileDialog {...({
    handleFetchBooks: refresh,
    history: {
      push
    }
  } as any)} />));
  const choose = () => act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === '选择本地文件夹')!));
  await choose();
  expect(host.textContent).toContain('尚未取得');
  expect(ConfigService.setItem).not.toHaveBeenCalled();
  await choose();
  expect(host.textContent).toContain('disk denied');
  expect(ConfigService.setItem).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
  act(() => root.unmount());
  host.remove();
});
