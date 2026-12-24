import React from 'react';
import { AppearanceProvider, useAppearance } from './theme/AppearanceProvider';
import { OverlayProvider } from './overlays/OverlayProvider';
import tokens from './theme/tokens.module.css';
import './entry.css';
import {BookTiltProvider} from './motion/BookTilt';
import {useScrollActivity} from './theme/scrollActivity';
import { ImportTaskProvider } from './imports/ImportTaskContext';
function Scope({
  children
}: {
  children: React.ReactNode;
}) {
  const {
    mode
  } = useAppearance();
  const scrollActivity=useScrollActivity();
  return <div onScrollCapture={scrollActivity} data-reader-ui-root="" data-ui-mode={mode} className={tokens.scope}><BookTiltProvider><ImportTaskProvider><OverlayProvider>{children}</OverlayProvider></ImportTaskProvider></BookTiltProvider></div>;
}
export function ReaderUiRoot({
  children
}: {
  children: React.ReactNode;
}) {
  return <AppearanceProvider><Scope>{children}</Scope></AppearanceProvider>;
}
