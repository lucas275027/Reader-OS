import React from 'react';
import { Message, Select } from '../primitives/Controls';
export function PreferenceSelect({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: {
    value: string;
    label: string;
  }[];
  onChange: (value: string) => void | Promise<unknown>;
}) {
  const [error, setError] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    inFlight = React.useRef(false),
    mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return <div><Select label={label} value={value} options={options.some(item => item.value === value) ? options : [{
      value,
      label: value || '默认'
    }, ...options]} onChange={async next => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusy(true);
      setError('');
      try {
        await onChange(next);
      } catch (reason) {
        if (mounted.current) setError(reason instanceof Error ? reason.message : '设置应用失败，请重试');
      } finally {
        inFlight.current = false;
        if (mounted.current) setBusy(false);
      }
    }} />{busy && <Message>正在应用…</Message>}{error && <Message error>{error}</Message>}</div>;
}
