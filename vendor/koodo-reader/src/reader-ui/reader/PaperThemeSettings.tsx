import React from 'react';
import type { ThemeListProps } from '../../components/readerSettings/themeList/interface';
import { AppAppearanceControl } from '../settings/AppAppearanceControl';
/** Compatibility entry: paper now always follows the independent application appearance. */
export function PaperThemeSettings(props: ThemeListProps) {
  return props.section === 'colors' ? null : <AppAppearanceControl />;
}
