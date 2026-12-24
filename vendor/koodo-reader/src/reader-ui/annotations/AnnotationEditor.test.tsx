import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { AnnotationEditor } from './AnnotationEditor';
import type { AnnotationDraft } from '../adapters/annotationCommands';
declare const jest: any, describe: any, it: any, expect: any, beforeEach: any, afterEach: any;
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    open,
    label,
    children,
    footer,
    onClose
  }: any) => open ? <section aria-label={label}><button onClick={onClose}>关闭{label}</button>{children}{footer}</section> : null
}));
jest.mock('../primitives/Controls', () => {
  const React = require('react');
  return {
    Button: ({
      children,
      tone,
      variant,
      startIcon,
      ...props
    }: any) => <button {...props}>{startIcon}{children}</button>,
    Field: ({
      label,
      children
    }: any) => <label>{label}{children}</label>,
    Input: (props: any) => <input {...props} />,
    Textarea: React.forwardRef((props: any, ref: any) => <textarea {...props} ref={ref} />),
    Select: () => null,
    Message: ({
      children,
      error
    }: any) => <p role={error ? 'alert' : 'status'}>{children}</p>
  };
});
const initial: AnnotationDraft = {
  bookKey: 'a',
  noteKey: 'n',
  quote: 'original',
  body: 'saved',
  tags: ['tag'],
  color: 'background-#ff0',
  anchor: {
    chapter: 'c',
    chapterIndex: 0,
    cfi: 'cfi',
    range: 'r',
    percentage: '.2'
  }
};
describe('annotation controlled editing', () => {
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
  const props = () => ({
    initialDraft: initial,
    onSave: jest.fn(async () => {}),
    onSaved: jest.fn(),
    onClose: jest.fn(),
    styles: [{
      value: 'background',
      label: '底色'
    }],
    colors: {
      background: ['#ff0']
    },
    parseColor: () => ({
      styleType: 'background',
      color: '#ff0'
    }),
    formatColor: (v: any) => v.styleType + '-' + v.color,
    standardTags: ['tag']
  });
  const click = (label: string) => act(() => {
    (Array.from(host.querySelectorAll('button')).find(e => e.textContent === label) as HTMLButtonElement).click();
  });
  const edit = (value: string) => act(() => Simulate.change(host.querySelector('textarea')!, ({
    target: {
      value
    }
  } as any)));
  it('cancel without edits does not save or delete the stored annotation', () => {
    const p = props();
    act(() => root.render(<AnnotationEditor {...p} />));
    click('取消');
    expect(p.onSave).not.toHaveBeenCalled();
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });
  it('keeps draft visible after save fails and allows retry', async () => {
    const p = props();
    p.onSave.mockRejectedValueOnce(new Error('Disk full'));
    act(() => root.render(<AnnotationEditor {...p} />));
    edit('unsaved words');
    await act(async () => click('保存'));
    expect(host.querySelector('textarea')?.value).toBe('unsaved words');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Disk full');
    expect(p.onSaved).not.toHaveBeenCalled();
    await act(async () => click('保存'));
    expect(p.onSaved).toHaveBeenCalledTimes(1);
  });
  it('asks before discarding edits and never deletes just because cancel was pressed', () => {
    const p = props();
    act(() => root.render(<AnnotationEditor {...p} />));
    edit('draft');
    click('取消');
    expect(host.textContent).toContain('放弃未保存的修改');
    expect(p.onClose).not.toHaveBeenCalled();
    click('继续编辑');
    expect(host.querySelector('textarea')?.value).toBe('draft');
    expect(p.onSave).not.toHaveBeenCalled();
  });
  it('ignores completion for a previous book after a new draft is shown', async () => {
    const p = props();
    let finish!: () => void;
    p.onSave = jest.fn(() => new Promise<void>(r => {
      finish = r;
    }));
    act(() => root.render(<AnnotationEditor {...p} />));
    edit('draft');
    click('保存');
    act(() => root.render(<AnnotationEditor {...p} initialDraft={{
      ...initial,
      bookKey: 'b',
      noteKey: 'new',
      body: 'other'
    }} />));
    await act(async () => finish());
    expect(host.querySelector('textarea')?.value).toBe('other');
    expect(p.onSaved).not.toHaveBeenCalled();
  });
  it('retains long quotes and all existing tags, and preserves the draft when AI tags fail', async () => {
    const p = props();
    const tags = Array.from({length:200}, (_,i)=>'tag-'+i);
    const quote = 'Long quote '.repeat(1000);
    act(()=>root.render(<AnnotationEditor {...p} initialDraft={{...initial,quote,tags}} onSuggest={async()=>{throw new Error('AI unavailable')}}/>));
    edit('my own thinking');
    await act(async()=>click('AI 推荐标签'));
    expect(host.querySelector('textarea')?.value).toBe('my own thinking');
    expect(host.textContent).toContain('AI unavailable');
    expect(host.textContent).toContain(quote);
    await act(async()=>click('保存'));
    expect(p.onSave.mock.calls[0][0].tags).toEqual(tags);
  });

});
