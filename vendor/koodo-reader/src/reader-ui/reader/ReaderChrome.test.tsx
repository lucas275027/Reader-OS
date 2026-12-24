import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { ReaderChrome, ReaderToolRail } from './ReaderChrome';
declare const it: any, expect: any, jest: any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const mockMode = jest.fn();
jest.mock('../theme/AppearanceProvider', () => ({
  useAppearance: () => ({
    mode: 'dark',
    setMode: mockMode
  })
}));
jest.mock('@flowstack-ui/brick', () => ({
  Toolbar: {
    Root: ({
      children,
      ariaLabel,
      ...props
    }: any) => <div {...props} aria-label={ariaLabel}>{children}</div>,
    Button: ({
      children,
      ...props
    }: any) => <button {...props}>{children}</button>,
    Separator: () => null
  }
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    children,
    variant,
    ...props
  }: any) => <button {...props}>{children}</button>,
  Message: ({
    children
  }: any) => <p role="alert">{children}</p>
}));
it('delegates panel actions, reports navigation failure and switches only app appearance', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el),
    select = jest.fn(),
    next = jest.fn().mockRejectedValueOnce(new Error('无法翻页'));
  await act(async () => root.render(<ReaderChrome title="测试书" chapter="第一章" percentage={20} active="contents" onSelect={select} onBack={() => {}} onPrevious={async () => {}} onNext={next} onProgress={() => {}} />));
  expect(el.querySelector('[aria-label="阅读工具栏"]')?.getAttribute('orientation')).toBe('vertical');
  expect(el.querySelector('[aria-label="阅读工具栏"]')?.querySelector('[aria-label="下一页"]')).toBeNull();
  const button = (name: string) => Array.from(el.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === name)!;
  await act(async () => Simulate.click(button('下一页')));
  expect(el.textContent).toContain('无法翻页');
  await act(async () => Simulate.click(button('笔记')));
  expect(select.mock.calls[0][0]).toBe('notes');
  await act(async () => Simulate.click(button('切换到浅色模式')));
  expect(mockMode).toHaveBeenCalledWith('light');
  await act(async () => root.unmount());
  el.remove();
});

it('keeps a visible playback state when the speech panel is closed',async()=>{
 const el=document.createElement('div'),root=createRoot(el);
 await act(async()=>root.render(<ReaderToolRail active={null} onSelect={()=>{}} speechStatus="播放中"/>));
 expect(el.querySelector('[aria-label="朗读"]')?.textContent).toContain('播放中');
 await act(async()=>root.render(<ReaderToolRail active={null} onSelect={()=>{}} speechStatus="已暂停"/>));
 expect(el.querySelector('[aria-label="朗读"]')?.textContent).toContain('已暂停');
 await act(async()=>root.unmount());
});
