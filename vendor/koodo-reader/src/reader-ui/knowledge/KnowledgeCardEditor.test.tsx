import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { KnowledgeCardEditor } from './KnowledgeCardEditor';
declare const jest: any, it: any, expect: any, beforeEach: any, afterEach: any;
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    open,
    label,
    children,
    footer
  }: any) => open ? <section aria-label={label}><h2>{label}</h2>{children}{footer}</section> : null
}));
jest.mock('../primitives/Controls', () => {
  const React = require('react');
  return {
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
    Select: () => null,
    Message: ({
      error,
      children
    }: any) => <p role={error ? 'alert' : 'status'}>{children}</p>
  };
});
const card: any = {
  id: 'existing-card',
  title: 'Original',
  statement: 'Source idea',
  reflection: 'Personal reflection',
  cardType: 'viewpoint',
  tags: ['tag'],
  sourceAnnotationIds: ['annotation'],
  sourceBookKeys: ['book'],
  relatedCardIds: ['related'],
  createdAt: 123,
  updatedAt: 456
};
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
const click = async (text: string) => act(async () => Simulate.click(Array.from(host.querySelectorAll('button')).find(e => e.textContent === text)!));
it('requires applying AI suggestions and preserves personal reflection and source identity on edit', async () => {
  const save = jest.fn(async () => {});
  act(() => root.render(<KnowledgeCardEditor initialCard={card} relatedCards={[]} onSave={save} onClose={() => {}} onSuggest={async () => ({
    title: 'Suggested',
    statement: 'Suggested idea',
    cardType: 'concept',
    tags: ['new']
  })} />));
  await click('AI 建议');
  expect((host.querySelector('input') as HTMLInputElement).value).toBe('Original');
  await click('应用建议');
  expect((host.querySelector('input') as HTMLInputElement).value).toBe('Suggested');
  expect(host.querySelectorAll('textarea')[1].value).toBe('Personal reflection');
  await click('保存知识卡');
  expect(save.mock.calls[0][0]).toMatchObject({
    id: 'existing-card',
    createdAt: 123,
    sourceAnnotationIds: ['annotation'],
    sourceBookKeys: ['book'],
    reflection: 'Personal reflection',
    relatedCardIds: ['related']
  });
});
it('retains drafts on failed writes and asks before discarding them', async () => {
  const close = jest.fn(),
    save = jest.fn(async () => {
      throw new Error('write failed');
    });
  act(() => root.render(<KnowledgeCardEditor initialCard={card} relatedCards={[]} onSave={save} onClose={close} />));
  act(() => {
    const input = host.querySelector('input')!;
    input.value = 'Edited';
    Simulate.change(input);
  });
  await click('保存知识卡');
  expect(host.querySelector('[role=alert]')?.textContent).toBe('write failed');
  expect((host.querySelector('input') as HTMLInputElement).value).toBe('Edited');
  await click('取消');
  expect(host.textContent).toContain('放弃未保存的知识卡修改');
  expect(close).not.toHaveBeenCalled();
});
