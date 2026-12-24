import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { TrashWorkspace } from './TrashWorkspace';
import DatabaseService from '../../utils/storage/databaseService';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
declare const it: any, expect: any, jest: any;
jest.mock('../../utils/storage/databaseService', () => {
  const mockJest = require('@jest/globals').jest;
  return {
    __esModule: true,
    default: {
      getRecord: mockJest.fn(),
      deleteRecord: mockJest.fn()
    }
  };
});
jest.mock('../../assets/lib/kookit-extra-browser.min', () => {
  const mockJest = require('@jest/globals').jest;
  return {
    ConfigService: {
      getItem:()=>null,
      setItem:mockJest.fn(),
      deleteListConfig: mockJest.fn()
    }
  };
});
jest.mock('./BookInspector', () => ({
  BookCover: () => null
}));
jest.mock('./BookRemovalPanel', () => ({
  BookRemovalPanel: () => null
}));
jest.mock('../primitives/Controls', () => ({
  Input: (props: any) => <input {...props} />,
  Button: ({
    tone,
    variant,
    ...props
  }: any) => <button {...props} />,
  Message: ({
    children
  }: any) => <div>{children}</div>
}));
it('loads persisted trash on the first mount and restores only the chosen record without deleting book data', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    refresh = jest.fn();
  document.body.append(host);
  (DatabaseService.getRecord as any).mockImplementation(async key => ({
    key,
    name: key === 'a' ? 'First book' : 'Other book',
    author: 'Author',
    format: 'EPUB'
  }));
  await act(async () => root.render(<TrashWorkspace deletedBooks={([{
    key: 'a'
  }, {
    key: 'b'
  }] as any)} onRefresh={refresh} />));
  expect(host.textContent).toContain('First book');
  expect(host.textContent).toContain('Other book');
  await act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === '恢复图书')!));
  expect(ConfigService.deleteListConfig).toHaveBeenCalledWith('a', 'deletedBooks');
  expect(ConfigService.deleteListConfig).toHaveBeenCalledTimes(1);
  expect(DatabaseService.deleteRecord).not.toHaveBeenCalled();
  expect(refresh).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
  host.remove();
});
