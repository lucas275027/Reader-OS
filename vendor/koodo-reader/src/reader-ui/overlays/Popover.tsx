import React from 'react';
import { Popover as BrickPopover } from '@flowstack-ui/brick';
import { useAppearance } from '../theme/AppearanceProvider';
import { useOverlayContainer } from './OverlayProvider';
import tokens from '../theme/tokens.module.css';
import glassCss from './GlassMaterial.module.css';
export function Popover({
  trigger,
  children,
  label
}: {
  trigger: React.ReactElement;
  children: React.ReactNode;
  label: string;
}) {
  const {
    mode
  } = useAppearance();
  const container = useOverlayContainer();
  return <BrickPopover.Root><BrickPopover.Trigger asChild>{trigger}</BrickPopover.Trigger><BrickPopover.Portal container={container}><BrickPopover.Content className={`${tokens.scope} ${glassCss.arrival}`} data-ui-mode={mode} aria-label={label}><BrickPopover.Body>{children}</BrickPopover.Body></BrickPopover.Content></BrickPopover.Portal></BrickPopover.Root>;
}
