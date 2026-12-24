import React from 'react';
import {isTaskNavigationKey} from './taskKeyboard';
import { Dialog as BrickDialog } from '@flowstack-ui/brick';
import { Button } from '../primitives/Controls';
import { OverlayProvider, useOverlayContainer, useTaskOrigin } from './OverlayProvider';
import { useAppearance } from '../theme/AppearanceProvider';
import { taskReturnTarget } from './taskFocus';
import tokens from '../theme/tokens.module.css';
import css from './TaskSurface.module.css';
export type CloseReason = 'escape' | 'outside' | 'action';
export interface DialogProps {
  open: boolean;
  label: string;
  onClose: (reason: CloseReason) => void;
  triggerRef?: React.RefObject<HTMLElement>;
  initialFocus?: React.RefObject<HTMLElement>;
  children: React.ReactNode;
  footer?: React.ReactNode;
  description?: string;
  contentStyle?: React.CSSProperties;
}
export function Dialog({
  open,
  label,
  onClose,
  triggerRef,
  initialFocus,
  children,
  footer,
  description,
  contentStyle
}: DialogProps) {
  const container = useOverlayContainer();
  const origin = useTaskOrigin(),
    returnFocus = React.useRef<HTMLElement | null>(null),
    wasOpen = React.useRef(false);
  if (open && !wasOpen.current) returnFocus.current = taskReturnTarget(document.activeElement, origin?.current || null);
  wasOpen.current = open;
  const {
    mode
  } = useAppearance();
  return <BrickDialog.Root open={open} onOpenChange={(next, reason) => {
    if (!next) onClose(reason === 'escapeKeyDown' ? 'escape' : reason === 'backdropClick' ? 'outside' : 'action');
  }}><BrickDialog.Portal container={container}><BrickDialog.Overlay className={tokens.scope} data-ui-mode={mode} /><BrickDialog.Content onKeyDown={event=>{if(isTaskNavigationKey(event))event.stopPropagation();}} size="lg" style={contentStyle} className={tokens.scope} data-ui-mode={mode} data-reader-ui-dialog="" aria-describedby={undefined} finalFocus={triggerRef || returnFocus} initialFocus={initialFocus}><BrickDialog.Header><div className={css.heading}><div className={css.headingText}><BrickDialog.Title>{label}</BrickDialog.Title>{description && <BrickDialog.Description>{description}</BrickDialog.Description>}</div><BrickDialog.Close asChild><Button aria-label={'关闭' + label} variant="ghost">关闭</Button></BrickDialog.Close></div></BrickDialog.Header><BrickDialog.Body><OverlayProvider>{children}</OverlayProvider></BrickDialog.Body>{footer && <BrickDialog.Footer>{footer}</BrickDialog.Footer>}</BrickDialog.Content></BrickDialog.Portal></BrickDialog.Root>;
}
