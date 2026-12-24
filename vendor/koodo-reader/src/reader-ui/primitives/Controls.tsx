import React from 'react';
import { useAppearance } from '../theme/AppearanceProvider';
import { useOverlayContainer } from '../overlays/OverlayProvider';
import tokens from '../theme/tokens.module.css';
import { Button as BrickButton, Input as BrickInput, Textarea as BrickTextarea, Field as BrickField, Select as BrickSelect } from '@flowstack-ui/brick';
export const Button = React.forwardRef<HTMLElement, React.ComponentProps<typeof BrickButton>>((props, ref) => <BrickButton size="md" variant="outline" {...props} ref={ref} />);
export function IconButton({
  label,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'children' | 'asChild' | 'render'> & {
  label: string;
  children: React.ReactNode;
}) {
  return <Button {...props} aria-label={label}>{children}</Button>;
}
export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<typeof BrickInput>>((props, ref) => <BrickInput size="md" {...props} ref={ref} />);
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<typeof BrickTextarea.Root>>((props, ref) => <BrickTextarea.Root size="md" {...props} ref={ref} />);
export function Field({
  label,
  children,
  error
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
}) {
  return <BrickField.Root invalid={!!error}><BrickField.Label>{label}</BrickField.Label>{children}{error && <BrickField.Error>{error}</BrickField.Error>}</BrickField.Root>;
}
export function Select({
  label,
  value,
  onChange,
  options,
  hideLabel = false
}: {
  label: string;
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  options: {
    value: string;
    label: string;
  }[];
}) {
  const {
    mode
  } = useAppearance();
  const container = useOverlayContainer();
  const control = <BrickSelect.Root value={value} onValueChange={onChange}><BrickSelect.Trigger aria-label={label}><BrickSelect.Value placeholder={options.find(option => option.value === value)?.label || "请选择"} /></BrickSelect.Trigger><BrickSelect.Portal container={container}><BrickSelect.Content className={tokens.scope} data-ui-mode={mode}>{options.map(option => <BrickSelect.Item value={option.value} key={option.value}>{option.label}</BrickSelect.Item>)}</BrickSelect.Content></BrickSelect.Portal></BrickSelect.Root>;
  return hideLabel ? control : <Field label={label}>{control}</Field>;
}
export function Message({
  children,
  error = false
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return <p role={error ? 'alert' : 'status'} style={{
    fontSize: 14,
    color: error ? 'var(--ui-danger)' : 'var(--ui-secondary)',
    overflowWrap: 'anywhere'
  }}>{children}</p>;
}
