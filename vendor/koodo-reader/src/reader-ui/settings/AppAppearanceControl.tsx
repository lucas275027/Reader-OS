import React from 'react';
import { ToggleGroup } from '@flowstack-ui/brick';
import { useAppearance } from '../theme/AppearanceProvider';
export function AppAppearanceControl() {
  const {
    mode,
    setMode
  } = useAppearance();
  return <ToggleGroup.Root type="single" attached variant="solid" shape="pill" value={mode} onValueChange={value => {
    if (value === 'light' || value === 'dark') setMode(value);
  }} aria-label="Reader OS 主题"><ToggleGroup.Item value="light">Light</ToggleGroup.Item><ToggleGroup.Item value="dark">Dark</ToggleGroup.Item></ToggleGroup.Root>;
}
