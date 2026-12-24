import {useSyncExternalStore} from 'react';
export type CoverMotionPreference = 'system' | 'on' | 'off';
const key = 'reader-os:cover-motion';
const change = 'reader-os:cover-motion-change';
const valid = (value: string | null): CoverMotionPreference => value === 'on' || value === 'off' ? value : 'system';
const read = (): CoverMotionPreference => {
 try { return valid(localStorage.getItem(key)); } catch { return 'system'; }
};
function subscribe(listener: () => void) {
 const storage = (event: StorageEvent) => {if (event.key === key || event.key === null) listener();};
 window.addEventListener(change, listener);
 window.addEventListener('storage', storage);
 return () => {window.removeEventListener(change, listener);window.removeEventListener('storage', storage);};
}
export function setCoverMotionPreference(value: CoverMotionPreference) {
 localStorage.setItem(key, valid(value));
 window.dispatchEvent(new Event(change));
}
export function useCoverMotionPreference() {
 return useSyncExternalStore(subscribe, read, () => 'system' as CoverMotionPreference);
}

/** Shared by cover hover and open/close flights; explicit opt-in stays local to Reader OS. */
export function isBookMotionEnabled():boolean {
 const value=read();
 return value==='on'||(value!=='off'&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
