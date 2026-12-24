let mockProgressSlider:any;
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { ProgressPanel } from './ProgressPanel';
declare const it: any, expect: any, jest: any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
jest.mock('../primitives/Controls', () => ({
  Button: ({
    children,
    ...props
  }: any) => <button {...props}>{children}</button>,
  Input: (props: any) => <input {...props} />,
  Field: ({
    label,
    children
  }: any) => <label>{label}{children}</label>,
  Message: ({
    children
  }: any) => <p role="alert">{children}</p>
}));
jest.mock('@flowstack-ui/brick', () => ({
  Slider: {
    Root: ({children,...props}: any) => {mockProgressSlider=props;return <div>{children}</div>;},
    Track: ({
      children
    }: any) => <div>{children}</div>,
    Range: () => null,
    Thumb: () => null
  }
}));
it('requires explicit jump, validates input and retains failed target for retry', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el),
    jump = jest.fn().mockRejectedValueOnce(new Error('定位失败')).mockResolvedValue(undefined);
  await act(async () => root.render(<ProgressPanel percentage={20} chapter={1} chapterCount={3} currentPage={2} totalPage={9} pageReady onNavigate={jump} />));
  const input = (el.querySelector('input[aria-label="跳转到页码"]') as HTMLInputElement);
  await act(async () => {
    Simulate.change(input, ({
      target: {
        value: '4'
      }
    } as any));
    Simulate.blur(input);
  });
  expect(jump).not.toHaveBeenCalled();
  const form = input.closest('form')!;
  await act(async () => Simulate.submit(form));
  expect(el.textContent).toContain('定位失败');
  expect(input.value).toBe('4');
  await act(async () => Simulate.submit(form));
  expect(jump).toHaveBeenLastCalledWith({
    kind: 'page',
    value: 4
  });
  await act(async () => Simulate.change(input, ({
    target: {
      value: '999'
    }
  } as any)));
  await act(async () => Simulate.submit(form));
  expect(jump).toHaveBeenCalledTimes(2);
  expect(el.textContent).toContain('1–9');
  await act(async () => root.unmount());
  el.remove();
});
it('returns focus inside the progress task after renderer navigation blurs its submitting control', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const jump = async () => {
    (document.activeElement as HTMLElement)?.blur();
  };
  await act(async () => root.render(<ProgressPanel percentage={0} chapter={1} chapterCount={2} currentPage={1} totalPage={4} pageReady onNavigate={jump} />));
  const input = (el.querySelector('input[aria-label="跳转到页码"]') as HTMLInputElement);
  await act(async () => Simulate.change(input, ({
    target: {
      value: '3'
    }
  } as any)));
  const form = input.closest('form')!,
    button = form.querySelector('button')!;
  button.focus();
  await act(async () => Simulate.submit(form));
  expect(form.contains(document.activeElement)).toBe(true);
  await act(async () => root.unmount());
  el.remove();
});
it('submits one navigation for repeated events while the command is pending', async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);let finish:any;const jump=jest.fn(()=>new Promise(resolve=>{finish=resolve;}));
 await act(async()=>root.render(<ProgressPanel percentage={0} chapter={1} chapterCount={2} currentPage={1} totalPage={4} pageReady onNavigate={jump}/>));
 const input=el.querySelector('input')!;await act(async()=>Simulate.change(input,{target:{value:'3'}} as any));
 await act(async()=>{Simulate.submit(input.closest('form')!);Simulate.submit(input.closest('form')!);});
 expect(jump).toHaveBeenCalledTimes(1);await act(async()=>finish());await act(async()=>root.unmount());el.remove();
});

it('accepts a scalar Slider commit for percentage navigation',async()=>{
 const host=document.createElement('div'),root=createRoot(host),navigate=jest.fn();
 try{await act(async()=>root.render(<ProgressPanel percentage={0} chapter={1} chapterCount={2} currentPage={1} totalPage={10} pageReady onNavigate={navigate}/>));
  await act(async()=>mockProgressSlider.onValueCommit(42));expect(navigate).toHaveBeenCalledWith({kind:'percentage',value:42});
 }finally{await act(async()=>root.unmount());}
});
