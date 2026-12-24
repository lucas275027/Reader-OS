export type ReaderAppearance = "light" | "dark";
export const READER_APPEARANCE_KEY = "reader-os:appearance";
export const READER_APPEARANCE_EVENT = "reader-os:appearance-change";
export function getReaderAppearance(): ReaderAppearance {
  try { return localStorage.getItem(READER_APPEARANCE_KEY) === "dark" ? "dark" : "light"; }
  catch { return "light"; }
}
export function setReaderAppearance(value: ReaderAppearance): void {
  try { localStorage.setItem(READER_APPEARANCE_KEY, value); } catch { /* Session choice is still broadcast when storage is unavailable. */ }
  window.dispatchEvent(new CustomEvent(READER_APPEARANCE_EVENT, { detail: value }));
}
