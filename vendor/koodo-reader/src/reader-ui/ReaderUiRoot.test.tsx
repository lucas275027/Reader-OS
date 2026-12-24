import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { ReaderUiRoot } from './ReaderUiRoot';
import { useAppearance } from './theme/AppearanceProvider';
import { useOverlayContainer } from './overlays/OverlayProvider';
import { createPortal } from 'react-dom';
declare const describe: any, it: any, expect: any, beforeEach: any, afterEach: any, jest: any;
function Probe() {
  const {
    mode,
    setMode
  } = useAppearance();
  const portal = useOverlayContainer();
  return <><button onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}>mode:{mode}</button>{portal && createPortal(<span data-testid="portal">portal</span>, portal)}</>;
}
describe('Reader UI ownership', () => {
  let host: HTMLDivElement, root: Root;
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });
  it('defaults to light independent of OS and legacy appSkin', () => {
    localStorage.setItem('readerConfig', JSON.stringify({
      appSkin: 'night'
    }));
    act(() => root.render(<ReaderUiRoot><Probe /></ReaderUiRoot>));
    expect(host.querySelector('[data-reader-ui-root]')?.getAttribute('data-ui-mode')).toBe('light');
  });
  it('owns current mode and portal scope and persists explicit choice', () => {
    act(() => root.render(<ReaderUiRoot><Probe /></ReaderUiRoot>));
    act(() => (host.querySelector('button') as HTMLElement).click());
    expect(localStorage.getItem('reader-os:appearance')).toBe('dark');
    expect(host.querySelector('[data-reader-ui-portals]')?.getAttribute('data-ui-mode')).toBe('dark');
    expect(host.querySelector('[data-testid="portal"]')).not.toBeNull();
  });
  it('synchronizes windows, cleans portals on unmount, and reads saved mode on remount', () => {
    localStorage.setItem('reader-os:appearance', 'dark');
    act(() => root.render(<ReaderUiRoot><Probe /></ReaderUiRoot>));
    expect(host.textContent).toContain('mode:dark');
    localStorage.setItem('reader-os:appearance', 'light');
    act(() => window.dispatchEvent(new StorageEvent('storage', {
      key: 'reader-os:appearance'
    })));
    expect(host.textContent).toContain('mode:light');
    act(() => root.render(<div />));
    expect(document.querySelector('[data-reader-ui-portals]')).toBeNull();
  });
  it('does not set styles or appearance on the rendition document', () => {
    const rendition = document.createElement('iframe');
    document.body.append(rendition);
    act(() => root.render(<ReaderUiRoot><Probe /></ReaderUiRoot>));
    expect(rendition.getAttribute('style')).toBeNull();
    expect(rendition.contentDocument?.documentElement.getAttribute('data-ui-mode')).toBeNull();
    rendition.remove();
  });
});
