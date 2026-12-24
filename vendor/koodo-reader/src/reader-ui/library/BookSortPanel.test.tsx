import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import SortDialog from '../../components/dialogs/sortBookDialog/component';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
declare const it: any, expect: any, jest: any;
jest.mock('../../assets/lib/kookit-extra-browser.min', () => {
  const m = require('@jest/globals').jest;
  return {
    ConfigService: {
      setReaderConfig: m.fn()
    }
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
  Select: ({
    label,
    value,
    onChange,
    options
  }: any) => <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>,
  Message: ({
    children
  }: any) => <p>{children}</p>
}));
it('keeps the previous sort object unchanged and only closes after settings and refresh succeed', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'),
    root = createRoot(host),
    original = {
      sort: 1,
      order: 2
    },
    close = jest.fn(),
    refresh = jest.fn(async () => {}),
    set = jest.fn();
  document.body.append(host);
  act(() => root.render(<SortDialog {...({
    bookSortCode: original,
    noteSortCode: {
      sort: 1,
      order: 2
    },
    mode: 'home',
    handleSortDisplay: close,
    handleFetchBooks: refresh,
    handleBookSortCode: set
  } as any)} />));
  act(() => {
    const select = host.querySelector('select')!;
    select.value = '2';
    Simulate.change(select);
  });
  (ConfigService.setReaderConfig as any).mockImplementationOnce(() => {
    throw Error('quota exceeded');
  }).mockImplementationOnce(() => {});
  const click = () => act(async () => Simulate.click([...host.querySelectorAll('button')].find(b => b.textContent === '应用排序')!));
  await click();
  expect(close).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(host.textContent).toContain('quota exceeded');
  await click();
  expect(set).toHaveBeenCalledWith({
    sort: 2,
    order: 2
  });
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledWith(false);
  expect(original).toEqual({
    sort: 1,
    order: 2
  });
  act(() => root.unmount());
  host.remove();
});
