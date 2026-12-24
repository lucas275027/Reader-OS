import React from 'react';
import {isTaskNavigationKey} from './taskKeyboard';
import { Drawer as BrickDrawer } from '@flowstack-ui/brick';
import { Button } from '../primitives/Controls';
import { useAppearance } from '../theme/AppearanceProvider';
import { OverlayProvider, useOverlayContainer } from './OverlayProvider';
import tokens from '../theme/tokens.module.css';
import css from './TaskSurface.module.css';
import type { DialogProps } from './Dialog';
export function Drawer({
  open,
  label,
  onClose,
  children,
  footer,
  triggerRef,
  initialFocus,
  description
}: DialogProps) {
  const {
    mode
  } = useAppearance();
  const container = useOverlayContainer();
  return <BrickDrawer.Root open={open} onOpenChange={(value, reason) => {
    if (!value) onClose(reason === 'escapeKeyDown' ? 'escape' : reason === 'backdropClick' ? 'outside' : 'action');
  }}><BrickDrawer.Portal container={container}><BrickDrawer.Overlay className={tokens.scope} data-ui-mode={mode} /><BrickDrawer.Content onKeyDown={event=>{if(isTaskNavigationKey(event))event.stopPropagation();}} size="lg" finalFocus={triggerRef} initialFocus={initialFocus} className={tokens.scope} data-ui-mode={mode} aria-describedby={undefined}><BrickDrawer.Header><div className={css.heading}><div className={css.headingText}><BrickDrawer.Title>{label}</BrickDrawer.Title>{description && <BrickDrawer.Description>{description}</BrickDrawer.Description>}</div><BrickDrawer.Close asChild><Button variant="ghost" aria-label={'关闭' + label}>关闭</Button></BrickDrawer.Close></div></BrickDrawer.Header><BrickDrawer.Body><OverlayProvider>{children}</OverlayProvider></BrickDrawer.Body>{footer && <BrickDrawer.Footer>{footer}</BrickDrawer.Footer>}</BrickDrawer.Content></BrickDrawer.Portal></BrickDrawer.Root>;
}
