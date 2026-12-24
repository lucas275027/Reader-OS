import { READER_APPEARANCE_EVENT, READER_APPEARANCE_KEY } from "./readerAppearance";
export type ReaderUiAppearance = "light" | "dark" | "system";
export type ResolvedReaderUiTheme = "light" | "dark";

export function resolveReaderUiTheme(
  preference: ReaderUiAppearance,
  prefersDark: boolean
): ResolvedReaderUiTheme {
  if (preference === "light" || preference === "dark") return preference;
  return prefersDark ? "dark" : "light";
}

export function readSystemPrefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function observeReaderUiTheme(refresh: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const storage = (event: StorageEvent) => { if (event.key === READER_APPEARANCE_KEY) refresh(); };
  window.addEventListener(READER_APPEARANCE_EVENT, refresh);
  window.addEventListener("storage", storage);
  return () => { window.removeEventListener(READER_APPEARANCE_EVENT, refresh); window.removeEventListener("storage", storage); };
}
