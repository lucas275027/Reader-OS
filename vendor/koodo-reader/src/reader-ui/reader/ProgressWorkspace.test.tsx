import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ProgressWorkspace } from './ProgressWorkspace';
declare const jest: any, it: any, expect: any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const mockSave = jest.fn(),
  mockPages = jest.fn();
jest.mock('../../assets/lib/kookit-extra-browser.min', () => ({
  ConfigService: {
    getAllListConfig: () => [],
    setObjectConfig: (...args: any[]) => mockSave(...args)
  }
}));
jest.mock('../../utils/reader/bookPageProgress', () => ({
  getReaderPageProgress: (...args: any[]) => mockPages(...args),
  jumpToReaderPage: () => Promise.resolve()
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    children,
    ...props
  }: any) => <button {...props}>{children}</button>,
  Message: ({
    children
  }: any) => <p>{children}</p>
}));
jest.mock('./ProgressPanel', () => ({
  ProgressPanel: ({
    percentage,
    currentPage
  }: any) => <output>{percentage}% / {currentPage}</output>
}));
function fixture(key: string, percentage: number) {
  const other = () => {},
    callbacks: any = {
      base: {
        rendered: [other],
        'page-changed': [other],
        'book-pagination-changed': [other]
      }
    };
  const rendition = {
    callbacks,
    on: (name: string, fn: any) => callbacks.base[name].push(fn),
    getPosition: () => ({
      percentage,
      chapterHref: 'one',
      chapterTitle: '第一章'
    })
  };
  return {
    props: ({
      currentBook: {
        key,
        format: 'EPUB'
      },
      htmlBook: {
        key,
        rendition,
        flattenChapters: [{
          href: 'one'
        }]
      },
      percentage,
      handleCurrentChapter: jest.fn(),
      handleFetchPercentage: jest.fn()
    } as any),
    rendition,
    other
  };
}
it('ignores old book completion, keeps legitimate zero progress and removes only own subscriptions on reopen', async () => {
  let finish: any;
  mockPages.mockReset().mockImplementationOnce(() => new Promise(resolve => {
    finish = resolve;
  })).mockResolvedValue({
    isReady: true,
    currentPage: 1,
    totalPage: 10
  });
  const a = fixture('a', .5),
    b = fixture('b', 0),
    el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<ProgressWorkspace {...a.props} />));
  await act(async () => root.render(<ProgressWorkspace {...b.props} />));
  expect(el.textContent).toBe('0% / 1');
  await act(async () => finish({
    isReady: true,
    currentPage: 8,
    totalPage: 10
  }));
  expect(el.textContent).toBe('0% / 1');
  Object.values(a.rendition.callbacks.base).forEach((callbacks: any) => expect(callbacks).toEqual([a.other]));
  await act(async () => root.render(<div />));
  Object.values(b.rendition.callbacks.base).forEach((callbacks: any) => expect(callbacks).toEqual([b.other]));
  await act(async () => root.render(<ProgressWorkspace {...b.props} />));
  expect(b.rendition.callbacks.base['page-changed']).toHaveLength(2);
  await act(async () => root.unmount());
  el.remove();
});
