import React from 'react';
import { Drawer } from '@flowstack-ui/brick';
import { useAppearance } from '../theme/AppearanceProvider';
import { OverlayProvider, useOverlayContainer } from '../overlays/OverlayProvider';
import { isTaskNavigationKey } from '../overlays/taskKeyboard';
import { Button } from '../primitives/Controls';
import { ReaderIcon } from '../primitives/ReaderIcon';
import type { DialogProps } from '../overlays/Dialog';
import tokens from '../theme/tokens.module.css';
import surface from './ReaderSurface.module.css';
import css from './ReaderPanel.module.css';
import glassCss from '../overlays/GlassMaterial.module.css';
/** Page-aligned presentation; Brick still owns modal focus, branches and dismissal. */
export function ReaderPanel({label,onClose,children,triggerRef,rail,style,wide=false,open=true}:Omit<DialogProps,'open'> & {rail?:React.ReactNode;style:React.CSSProperties;wide?:boolean;open?:boolean}) {
 const {mode}=useAppearance(),container=useOverlayContainer();
 // Brick 0.2.2 retains positioned state after exit; reuse it only within one open session.
 const session=React.useRef({open:false,id:0});
 if(open&&!session.current.open)session.current.id++;
 session.current.open=open;
 const last=React.useRef({label,wide,children});
 if(open)last.current={label,wide,children};
 const visible=last.current;
 const scope=`${tokens.scope} ${surface.surface}`;
 return <Drawer.Root key={session.current.id} open={open} onOpenChange={(open,reason)=>{if(!open)onClose(reason==='escapeKeyDown'?'escape':reason==='backdropClick'?'outside':'action');}}>
  <Drawer.Portal container={container}>
   <Drawer.Overlay className={`${scope} ${css.scrim}`} data-reader-ui-theme={mode} data-ui-mode={mode}/>
   <Drawer.Content size={visible.wide?'lg':'md'} finalFocus={triggerRef} className={`${scope} ${css.panel} ${glassCss.arrival}`} style={style} data-reader-ui-theme={mode} data-ui-mode={mode} data-reader-panel={visible.wide?'wide':'standard'} onKeyDown={event=>{if(isTaskNavigationKey(event))event.stopPropagation();}}>
    <Drawer.Header className={css.header}><Drawer.Title>{visible.label}</Drawer.Title><Drawer.Close asChild><Button size="sm" variant="ghost" tone="neutral" aria-label={`关闭${visible.label}`} title="关闭"><ReaderIcon name="close" /></Button></Drawer.Close></Drawer.Header>
    <Drawer.Body className={css.body}><OverlayProvider>{visible.children}</OverlayProvider></Drawer.Body>
   </Drawer.Content>
   {open&&rail&&<Drawer.Branch className={`${scope} ${css.rail}`} style={style} data-reader-ui-theme={mode} data-ui-mode={mode} onKeyDown={event=>{if(isTaskNavigationKey(event))event.stopPropagation();}}>{rail}</Drawer.Branch>}
  </Drawer.Portal>
 </Drawer.Root>;
}
