import React from 'react';
import { useAppearance } from '../theme/AppearanceProvider';
import tokens from '../theme/tokens.module.css';
const TaskOriginContext = React.createContext<React.MutableRefObject<HTMLElement | null> | null>(null);
export const useTaskOrigin = () => React.useContext(TaskOriginContext);
const Context = React.createContext<HTMLElement | null>(null);
export function OverlayProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const inheritedOrigin = React.useContext(TaskOriginContext);
  const ownOrigin = React.useRef<HTMLElement | null>(null);
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);
  const {
    mode
  } = useAppearance();
  return <TaskOriginContext.Provider value={inheritedOrigin || ownOrigin}><Context.Provider value={container}>{children}<div ref={setContainer} className={tokens.scope} data-reader-ui-portals="" data-ui-mode={mode} data-reader-ui-theme={mode} /></Context.Provider></TaskOriginContext.Provider>;
}
export const useOverlayContainer = () => React.useContext(Context);
