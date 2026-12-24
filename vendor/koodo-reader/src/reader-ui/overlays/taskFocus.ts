/** Menu items disappear when a task opens; retain their actual trigger as the return target. */
export function taskReturnTarget(active: Element | null, menuTrigger: HTMLElement | null): HTMLElement | null {
  if (active instanceof HTMLElement && active.isConnected && active !== document.body && active.getAttribute('role') !== 'menuitem' && active.matches('button,input,textarea,select,a[href],[tabindex]')) return active;
  return menuTrigger?.isConnected ? menuTrigger : null;
}
