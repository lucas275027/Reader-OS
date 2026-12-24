declare const test: any, expect: any, jest: any;
import { resolveReaderUiTheme, observeReaderUiTheme } from "./readerUiTheme";

test("explicit appearance remains stable while system appearance changes", () => {
  expect(resolveReaderUiTheme("light", true)).toBe("light");
  expect(resolveReaderUiTheme("dark", false)).toBe("dark");
  expect(resolveReaderUiTheme("system", true)).toBe("dark");
});

test("OS appearance never notifies independent application surfaces", () => {
  const listeners = new Set<() => void>();
  const query = { matches: false, addEventListener: (_: string, fn: () => void) => listeners.add(fn), removeEventListener: (_: string, fn: () => void) => listeners.delete(fn) };
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => query });
  const refresh = jest.fn();
  const stop = observeReaderUiTheme(refresh);
  query.matches = true;
  listeners.forEach(fn => fn());
  expect(refresh).toHaveBeenCalledTimes(0);
  stop();
  listeners.forEach(fn => fn());
  expect(refresh).toHaveBeenCalledTimes(0);
});

import { getReaderAppearance, setReaderAppearance } from "./readerAppearance";
test("Reader OS ignores host and OS appearance and remembers its own choice", () => {
  localStorage.clear();
  document.documentElement.className = "theme-dark";
  document.documentElement.style.setProperty("--background-primary", "magenta");
  expect(getReaderAppearance()).toBe("light");
  setReaderAppearance("dark");
  document.documentElement.className = "theme-light";
  expect(getReaderAppearance()).toBe("dark");
  setReaderAppearance("light");
  expect(getReaderAppearance()).toBe("light");
});
test("appearance observers refresh open surfaces and stop after cleanup", () => {
  const refresh = jest.fn();
  const stop = observeReaderUiTheme(refresh);
  setReaderAppearance("dark");
  expect(refresh).toHaveBeenCalledTimes(1);
  stop();
  setReaderAppearance("light");
  expect(refresh).toHaveBeenCalledTimes(1);
});
