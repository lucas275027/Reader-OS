import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { BookActions } from './BookActions';
declare const jest: any, describe: any, it: any, expect: any, beforeEach: any, afterEach: any;
jest.mock('../overlays/Menu', () => ({
  Menu: ({
    actions
  }: any) => <nav>{actions.map((a: any) => <div key={a.id}><button disabled={a.disabled} onClick={a.onSelect}>{a.label}</button>{a.children?.map((child:any)=><button key={child.id} disabled={child.disabled} onClick={child.onSelect}>{child.label}</button>)}</div>)}</nav>
}));
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    open,
    label,
    children
  }: any) => open ? <section aria-label={label}>{children}</section> : null
}));
jest.mock('../primitives/Controls', () => ({
  Button: ({
    children,
    tone,
    variant,
    ...props
  }: any) => <button {...props}>{children}</button>,
  Field: ({
    label,
    children
  }: any) => <label>{label}{children}</label>,
  Select: ({
    label,
    value,
    onChange,
    options
  }: any) => <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>,
  Message: ({
    children,
    error
  }: any) => <p role={error ? 'alert' : 'status'}>{children}</p>
}));
describe('book task flow', () => {
  let host: HTMLDivElement, root: Root;
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });
  const props = {
    trigger: <button>更多</button>,
    bookKey: 'a',
    bookName: 'A',
    favorite: false,
    pinned: false,
    trash: false,
    format: 'EPUB',
    canLocate: false
  };
  const click = (text: string) => act(() => {
    (Array.from(host.querySelectorAll('button')).find(e => e.textContent === text) as HTMLButtonElement).click();
  });
  it('keeps seven first-level actions and preserves commands inside named submenus',async()=>{
    const execute=jest.fn(async()=>{});
    act(()=>root.render(<BookActions {...props} execute={execute}/>));
    expect(host.querySelectorAll('nav>div')).toHaveLength(7);
    expect(host.textContent).toContain('整理图书');expect(host.textContent).toContain('阅读状态');expect(host.textContent).toContain('文件工具');
    await act(async()=>click('标为已读'));expect(execute).toHaveBeenCalledWith('read-finished',undefined);
  });
  it('uses a task panel for export and preserves original, cover, note, highlight and dictionary choices', () => {
    act(() => root.render(<BookActions {...props} execute={jest.fn()} />));
    click('导出…');
    expect(host.querySelectorAll('select').length).toBe(1);
    expect(Array.from(host.querySelectorAll('option')).map(e => e.value)).toEqual(['original', 'cover', 'notes', 'highlights', 'dictionary']);
    expect(host.querySelector('[aria-label="导出图书内容"]')).not.toBeNull();
  });
  it('does not execute unsupported platform or PDF pre-cache commands', () => {
    const execute = jest.fn();
    act(() => root.render(<BookActions {...props} format="PDF" execute={execute} />));
    click('文件与离线工具…');
    expect(host.textContent).not.toContain('在文件夹中显示');
    expect((Array.from(host.querySelectorAll('button')).find(e => e.textContent === '生成预缓存') as HTMLButtonElement).disabled).toBe(true);
    expect(execute).not.toHaveBeenCalled();
  });
  it('shows service errors and re-enables retry without false success', async () => {
    const execute = jest.fn().mockRejectedValue(new Error('文件不可用'));
    act(() => root.render(<BookActions {...props} execute={execute} />));
    await act(async () => {
      click('打开阅读');
    });
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('文件不可用');
    expect(host.textContent).not.toContain('操作已完成');
    expect((host.querySelector('button') as HTMLButtonElement).disabled).toBe(false);
  });
  it('does not carry stale async completion into another book', async () => {
    let finish!: () => void;
    const execute = jest.fn(() => new Promise<void>(resolve => {
      finish = resolve;
    }));
    act(() => root.render(<BookActions {...props} execute={execute} />));
    click('打开阅读');
    act(() => root.render(<BookActions {...props} bookKey="b" bookName="B" execute={execute} />));
    await act(async () => finish());
    expect(host.textContent).not.toContain('操作已完成');
  });
  it('trash offers restore independently of normal commands', () => {
    act(() => root.render(<BookActions {...props} trash execute={jest.fn()} />));
    expect(host.querySelector('nav')?.textContent).toBe('恢复图书');
  });
  it('does not report completion merely because an edit or shelf task was opened',async()=>{
    const execute=jest.fn(async()=>{});
    act(()=>root.render(<BookActions {...props} execute={execute}/>));
    await act(async()=>click('编辑图书信息…'));
    expect(execute).toHaveBeenCalledWith('edit',undefined);
    expect(host.textContent).not.toContain('操作已完成');
  });

});
