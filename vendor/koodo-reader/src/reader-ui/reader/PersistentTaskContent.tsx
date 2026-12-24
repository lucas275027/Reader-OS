import React from 'react';
import { createPortal } from 'react-dom';
import { isTaskNavigationKey } from '../overlays/taskKeyboard';
/** Stable React portal ownership keeps the playback service alive when its task UI closes. */
export function PersistentTaskContent({target,children}:{target:HTMLElement|null;children:React.ReactNode}) {
 const [host]=React.useState(()=>document.createElement('div'));
 const parking=React.useRef<HTMLDivElement>(null);
 React.useLayoutEffect(()=>{(target || parking.current)?.appendChild(host);return()=>{host.remove();};},[target,host]);
 return <div ref={parking} hidden data-reader-service-parking="">{createPortal(<div onKeyDown={event=>{if(isTaskNavigationKey(event))event.stopPropagation();}}>{children}</div>,host)}</div>;
}
