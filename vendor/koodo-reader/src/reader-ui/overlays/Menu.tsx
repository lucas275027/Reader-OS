import React from 'react';
import { DropdownMenu } from '@flowstack-ui/brick';
import { useAppearance } from '../theme/AppearanceProvider';
import { useOverlayContainer, useTaskOrigin } from './OverlayProvider';
import tokens from '../theme/tokens.module.css';
import glassCss from './GlassMaterial.module.css';
export interface MenuAction {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  onSelect?: () => void;
  children?: MenuAction[];
  group?: string;
}
export function Menu({
  trigger,
  triggerRef,
  actions,
  glass = false
}: {
  trigger: React.ReactElement;
  triggerRef?: React.RefObject<HTMLElement>;
  actions: MenuAction[];
  glass?: boolean;
}) {
  const {
    mode
  } = useAppearance();
  const container = useOverlayContainer();
  const origin = useTaskOrigin(),
    ownTrigger = React.useRef<HTMLElement>(null);
  const returnTrigger = triggerRef || ownTrigger;
  const [side, setSide] = React.useState<"top" | "bottom">("bottom");
  const chooseSide = (open: boolean) => {
    const button = returnTrigger.current;
    if (!open || !button) return;
    const rect = button.getBoundingClientRect();
    const height = button.ownerDocument.defaultView?.innerHeight || 0;
    // Start on the roomier side before the menu's available-height constraint is measured.
    setSide(rect.top > height - rect.bottom ? "top" : "bottom");
  };
  const contentClass = `${tokens.scope} ${glassCss.arrival}${glass?' '+glassCss.menu:''}`;
  const renderActions = (entries: MenuAction[]): React.ReactNode => entries.map((action,index)=><React.Fragment key={action.id}>
    {index>0&&action.group!==entries[index-1].group&&<DropdownMenu.Separator/>}
    {action.children?.length ? <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger value={action.id} textValue={action.label} disabled={action.disabled}><DropdownMenu.ItemLabel>{action.label}</DropdownMenu.ItemLabel></DropdownMenu.SubTrigger>
      <DropdownMenu.Portal container={container}><DropdownMenu.SubContent className={contentClass} data-ui-mode={mode} sideOffset={6}>{renderActions(action.children)}</DropdownMenu.SubContent></DropdownMenu.Portal>
    </DropdownMenu.Sub> : <DropdownMenu.Item value={action.id} textValue={action.label} disabled={action.disabled} tone={action.danger?'danger':undefined} onSelect={()=>{
      if(origin)origin.current=returnTrigger.current;
      action.onSelect?.();
    }}><DropdownMenu.ItemLabel>{action.label}</DropdownMenu.ItemLabel></DropdownMenu.Item>}
  </React.Fragment>);
  return <DropdownMenu.Root onOpenChange={chooseSide}><DropdownMenu.Trigger ref={returnTrigger} asChild>{trigger}</DropdownMenu.Trigger><DropdownMenu.Portal container={container}><DropdownMenu.Content className={contentClass} data-ui-mode={mode} align="end" side={side} sideOffset={8}>{renderActions(actions)}</DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>;
}
