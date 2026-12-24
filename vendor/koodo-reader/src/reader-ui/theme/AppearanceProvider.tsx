import React from 'react';
import { getReaderAppearance, setReaderAppearance, READER_APPEARANCE_EVENT, READER_APPEARANCE_KEY, ReaderAppearance } from '../../pages/manager/readerAppearance';
interface Appearance {
  mode: ReaderAppearance;
  setMode: (mode: ReaderAppearance) => void;
}
const Context = React.createContext<Appearance | null>(null);
export function AppearanceProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const [mode, update] = React.useState<ReaderAppearance>(getReaderAppearance);
  React.useEffect(() => {
    const change = (event: Event) => {
      const next = (event as CustomEvent).detail;
      update(next === 'dark' || next === 'light' ? next : getReaderAppearance());
    };
    const storage = (event: StorageEvent) => {
      if (event.key === READER_APPEARANCE_KEY || event.key === null) update(getReaderAppearance());
    };
    window.addEventListener(READER_APPEARANCE_EVENT, change);
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener(READER_APPEARANCE_EVENT, change);
      window.removeEventListener('storage', storage);
    };
  }, []);
  const setMode = React.useCallback((next: ReaderAppearance) => {
    update(next);
    setReaderAppearance(next);
  }, []);
  return <Context.Provider value={React.useMemo(() => ({
    mode,
    setMode
  }), [mode, setMode])}>{children}</Context.Provider>;
}
export function useAppearance() {
  const value = React.useContext(Context);
  if (!value) throw new Error('ReaderUiRoot is required');
  return value;
}
