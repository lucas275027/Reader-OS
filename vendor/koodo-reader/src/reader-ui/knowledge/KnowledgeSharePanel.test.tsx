import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { KnowledgeSharePanel } from './KnowledgeSharePanel';
declare const jest: any, it: any, expect: any, beforeEach: any, afterEach: any;
jest.mock('../overlays/Dialog', () => ({
  Dialog: ({
    label,
    children,
    footer
  }: any) => <section aria-label={label}>{children}{footer}</section>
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
    error,
    children
  }: any) => <p role={error ? 'alert' : 'status'}>{children}</p>
}));
jest.mock('../../utils/reader/readerCenterKnowledgeCardPoster', () => ({
  renderReaderCenterKnowledgeCardPoster: require("@jest/globals").jest.fn(() => ({
    toDataURL: () => 'data:image/png;base64,cHJldmlldw==',
    toBlob: (cb: any) => cb(new Blob(['png'], {
      type: 'image/png'
    }))
  })),
  sanitizeKnowledgeCardPosterFilename: () => 'card.png'
}));
const card: any = {
  id: 'one',
  title: 'Title',
  statement: 'Statement',
  reflection: '',
  tags: [],
  sourceAnnotationIds: [],
  sourceBookKeys: [],
  relatedCardIds: [],
  createdAt: 1,
  updatedAt: 2
};
let root: Root, host: HTMLDivElement, writeText: any;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  require('../../utils/reader/readerCenterKnowledgeCardPoster').renderReaderCenterKnowledgeCardPoster.mockImplementation(()=>({toDataURL:()=> 'data:image/png;base64,cHJldmlldw==',toBlob:(cb:any)=>cb(new Blob(['png'],{type:'image/png'}))}));
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  writeText = jest.fn(async () => {});
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText
    }
  });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const render = async (props: any = {}) => act(async () => {
  root.render(<KnowledgeSharePanel card={card} onClose={() => {}} {...props} />);
});
const click = async (text: string) => act(async () => {
  Simulate.click(Array.from(host.querySelectorAll('button')).find(b => b.textContent === text)!);
});
it('generates a complete preview automatically and separates poster style from application appearance', async () => {
  await render();
  expect(host.querySelector('img')?.getAttribute('alt')).toBe('Title 知识卡预览');
  expect(host.querySelector('select')?.getAttribute('aria-label')).toBe('卡片样式');
  expect(host.textContent).toContain('1080 × 1440');
  expect(host.textContent).toContain('暂无可用的图书来源');
});
it('copies portable Markdown and exposes a clipboard failure for retry', async () => {
  await render();
  writeText.mockRejectedValueOnce(new Error('clipboard denied'));
  await click('复制 Markdown');
  expect(host.querySelector('[role=alert]')?.textContent).toBe('clipboard denied');
  await click('复制 Markdown');
  expect(host.textContent).toContain('Markdown 已复制');
  expect(writeText.mock.calls[1][0]).toContain('# Title');
});
it('does not show a previous card completion after switching cards during export', async () => {
  let done: any;
  writeText.mockImplementation(() => new Promise(resolve => {
    done = resolve;
  }));
  await render();
  await click('复制 Markdown');
  await render({
    card: {
      ...card,
      id: 'two',
      title: 'Other'
    }
  });
  await act(async () => done());
  expect(host.textContent).not.toContain('Markdown 已复制');
  expect(host.querySelector('img')?.getAttribute('alt')).toBe('Other 知识卡预览');
});
it('exports the PNG blob with the existing filename contract and cleans up its URL',async()=>{const create=Object.defineProperty(URL,'createObjectURL',{configurable:true,value:jest.fn(()=> 'blob:card-export')});Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:jest.fn()});let filename='';const click=jest.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){filename=this.download;expect(this.href).toContain('blob:card-export')});await render();await act(async()=>{Simulate.click(Array.from(host.querySelectorAll('button')).find(button=>button.textContent==='导出 PNG')!)});expect(filename).toBe('card.png');expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-export');expect(host.textContent).toContain('PNG 已导出');click.mockRestore()});

it('dates each generated image now and reuses the preview canvas for image export across midnight',async()=>{
 const poster=require('../../utils/reader/readerCenterKnowledgeCardPoster').renderReaderCenterKnowledgeCardPoster;
 const now=jest.spyOn(Date,'now').mockReturnValue(new Date(2026,9,18,23,59).getTime());
 poster.mockClear();await render();
 expect(poster.mock.calls[0][0].createdAt).toBe(Date.now());expect(card.createdAt).toBe(1);
 const count=poster.mock.calls.length;now.mockReturnValue(new Date(2026,9,19,0,1).getTime());
 await click('复制图片');expect(poster.mock.calls.length).toBe(count);
 await click('重新生成');expect(poster.mock.calls.at(-1)[0].createdAt).toBe(Date.now());
 now.mockRestore();
});
