import React from 'react';
import { ReaderPanel } from './ReaderPanel';
import { PersistentTaskContent } from './PersistentTaskContent';
type PanelProps=React.ComponentProps<typeof ReaderPanel>;
export function SpeechWorkspace({open,children,...panel}:{open:boolean}&PanelProps) {
 const [target,setTarget]=React.useState<HTMLDivElement|null>(null);
 return <><PersistentTaskContent target={open?target:null}>{children}</PersistentTaskContent><ReaderPanel {...panel} open={open}><div ref={setTarget}/></ReaderPanel></>;
}
