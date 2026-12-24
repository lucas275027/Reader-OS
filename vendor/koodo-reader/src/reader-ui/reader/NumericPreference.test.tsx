let mockNumericSlider:any;
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { NumericPreference } from './NumericPreference';
declare const it: any, jest: any, expect: any;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
jest.mock('../primitives/Controls', () => ({
  Button: ({
    children,
    ...props
  }: any) => <button {...props}>{children}</button>,
  Field: ({
    label,
    children
  }: any) => <label>{label}{children}</label>,
  Message: ({
    children
  }: any) => <p role="alert">{children}</p>
}));
jest.mock('@flowstack-ui/brick', () => {
  const React = require('react'),
    Context = React.createContext({
      value: 0,
      onValueChange: () => {}
    });
  return {
    Slider: {
      Root: ({children, ...props}: any) => {mockNumericSlider=props;return <div role="slider" aria-label={props["aria-label"]}>{children}</div>;},
      Track: ({
        children
      }: any) => <div>{children}</div>,
      Range: () => null,
      Thumb: () => null
    },
    NumberInput: {
      Root: ({
        value,
        onValueChange,
        children
      }: any) => <Context.Provider value={{
        value,
        onValueChange
      }}>{children}</Context.Provider>,
      Input: () => {
        const ctx = React.useContext(Context);
        return <input value={ctx.value ?? ''} onChange={e => ctx.onValueChange(e.target.value === '' ? null : Number(e.target.value))} />;
      },
      Increment: () => null,
      Decrement: () => null
    }
  };
});
it('keeps exact numeric drafts until explicit apply and retains them after failure', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el),
    commit = jest.fn().mockRejectedValueOnce(new Error('保存失败')).mockResolvedValue(undefined);
  await act(async () => root.render(<NumericPreference label="字号" value={18} min={13} max={40} step={1} onCommit={commit} />));
  expect(el.querySelector('[role="slider"]')?.getAttribute('aria-label')).toBe('字号');
  const input = el.querySelector('input')!;
  await act(async () => Simulate.change(input, ({
    target: {
      value: '26'
    }
  } as any)));
  expect(commit).not.toHaveBeenCalled();
  await act(async () => Simulate.submit(el.querySelector('form')!));
  expect(el.textContent).toContain('保存失败');
  expect(input.value).toBe('26');
  await act(async () => Simulate.submit(el.querySelector('form')!));
  expect(commit).toHaveBeenLastCalledWith(26);
  await act(async () => root.unmount());
  el.remove();
});

it('accepts the installed Slider single-value callback shape',async()=>{
 const host=document.createElement('div'),root=createRoot(host),commit=jest.fn();
 try{await act(async()=>root.render(<NumericPreference label="字号" value={18} min={13} max={40} step={1} onCommit={commit}/>));
  act(()=>mockNumericSlider.onValueChange(24));await act(async()=>mockNumericSlider.onValueCommit(24));expect(commit).toHaveBeenCalledWith(24);expect(host.textContent).not.toContain('请输入有效数值');
 }finally{await act(async()=>root.unmount());}
});
