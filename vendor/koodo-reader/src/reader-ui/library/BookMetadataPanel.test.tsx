import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { BookMetadataPanel } from './BookMetadataPanel';
declare const jest: any, it: any, expect: any, beforeEach: any, afterEach: any;
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    open,
    label,
    children,
    footer
  }: any) => open ? <section aria-label={label}><h2>{label}</h2>{children}{footer}</section> : null
}));
jest.mock('@flowstack-ui/brick', () => ({
  FileUpload: {
    Root: ({
      children
    }: any) => <div>{children}</div>,
    HiddenInput: () => <input type="file" />,
    Trigger: ({
      children
    }: any) => <button>{children}</button>
  }
}));
jest.mock('../primitives/Controls', () => {
  const React = require('react');
  return {
    Select: ({label,value,onChange,options}:any)=><select aria-label={label} value={value} onChange={e=>onChange(e.currentTarget.value)}>{options.map((o:any)=><option key={o.value} value={o.value}>{o.label}</option>)}</select>,
    Button: ({
      tone,
      variant,
      ...props
    }: any) => <button {...props} />,
    Input: React.forwardRef((props: any, ref: any) => <input {...props} ref={ref} />),
    Textarea: (props: any) => <textarea {...props} />,
    Field: ({
      label,
      children
    }: any) => <label>{label}{children}</label>,
    Message: ({
      error,
      children
    }: any) => <p role={error ? 'alert' : 'status'}>{children}</p>
  };
});
const book: any = {
  key: 'book',
  name: 'Original',
  author: 'Author',
  publisher: 'Publisher',
  description: 'Description',
  path: 'file.epub'
};
let root: Root, host: HTMLDivElement;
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
const click = async (text: string) => act(async () => Simulate.click(Array.from(host.querySelectorAll('button')).find(e => e.textContent === text)!));
it('keeps edited fields after a failed save without mutating the source book', async () => {
  const save = jest.fn(async () => {
    throw new Error('disk denied');
  });
  act(() => root.render(<BookMetadataPanel book={book} initialCover="" onSave={save} onClose={() => {}} onLookup={async () => []} />));
  const input = host.querySelectorAll('input')[1];
  act(() => {
    input.value = 'Edited';
    Simulate.change(input);
  });
  await click('保存信息');
  expect(input.value).toBe('Edited');
  expect(book.name).toBe('Original');
  expect(host.querySelector('[role=alert]')?.textContent).toBe('disk denied');
  await click('取消');
  expect(host.textContent).toContain('放弃未保存的图书信息');
});
it('allows an unchanged draft to close without a save or deletion', async () => {
  const close = jest.fn(),
    save = jest.fn();
  act(() => root.render(<BookMetadataPanel book={book} initialCover="" onSave={save} onClose={close} onLookup={async () => []} />));
  await click('取消');
  expect(close).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled();
});
it('fills only empty metadata into the draft and waits for explicit save',async()=>{
 const original={...book,description:''},save=jest.fn(async()=>{}),ai=jest.fn(async()=>({name:'Wrong title',description:'AI 简介'}));
 act(()=>root.render(<BookMetadataPanel book={original} initialCover="" onSave={save} onClose={()=>{}} onLookup={async()=>[]} onAiFill={ai}/>));
 await click('AI 补齐空缺信息');
 expect(host.querySelector('textarea')!.value).toBe('AI 简介');expect(original.description).toBe('');expect(save).not.toHaveBeenCalled();expect(host.textContent).toContain('请核对后保存');
 await click('保存信息');expect(save.mock.calls[0][0]).toMatchObject({name:'Original',description:'AI 简介'});
});
it('ignores a late AI response after stopping the request',async()=>{
 let finish:any,signal:AbortSignal;const ai=(_draft:any,next:AbortSignal)=>{signal=next;return new Promise<any>(resolve=>{finish=resolve;});};
 const original={...book,description:''};act(()=>root.render(<BookMetadataPanel book={original} initialCover="" onSave={async()=>{}} onClose={()=>{}} onLookup={async()=>[]} onAiFill={ai}/>));
 await click('AI 补齐空缺信息');await click('停止补齐');expect(signal!.aborted).toBe(true);
 await act(async()=>finish({description:'Late'}));expect(host.querySelector('textarea')!.value).toBe('');
});

it('passes the selected source and explicitly rewrites a weak description only in the draft',async()=>{
 const save=jest.fn(),ai=jest.fn(async()=>({description:'改进后的完整简介',_notice:'根据 Google Books 整理',_source:{label:'Google Books',url:'https://books.google.com/books?id=a'}}));
 act(()=>root.render(<BookMetadataPanel book={book} initialCover="" onSave={save} onClose={()=>{}} onLookup={async()=>[]} onAiFill={ai}/>));
 const select=host.querySelector<HTMLSelectElement>('select[aria-label="数据来源"]')!;act(()=>{select.value='google';Simulate.change(select);});await click('优化已有简介');
 expect(ai.mock.calls[0][2]).toMatchObject({source:'google',rewriteDescription:true});expect(host.querySelector('textarea')!.value).toBe('改进后的完整简介');expect(book.description).toBe('Description');expect(save).not.toHaveBeenCalled();expect(host.querySelector('a')?.href).toContain('books.google.com');
});
it('edits classifications in the metadata form without altering the source book',async()=>{
 const save=jest.fn(async()=>{});act(()=>root.render(<BookMetadataPanel book={book} initialCover="" onSave={save} onClose={()=>{}} onLookup={async()=>[]}/>));
 const input=host.querySelector('[aria-label="跨领域标签"]') as HTMLInputElement;
 act(()=>{input.value='#系统思考，经济/制度';Simulate.change(input);});await click('保存信息');
 expect(save.mock.calls[0][0].tags).toEqual(['系统思考','经济/制度']);expect(book.tags).toBeUndefined();
});
