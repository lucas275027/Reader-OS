import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import localforage from "localforage";
import fs from "fs";
import path from "path";
import { readCssWithImports } from "../../../testUtils/readCssWithImports";
import OperationPanel from "./component";
import DatabaseService from "../../../utils/storage/databaseService";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";

declare const jest: any, describe: any, it: any, expect: any, beforeEach: any, afterEach: any;
jest.mock("../../../reader-ui/primitives/Controls",()=>({Button:({children,variant,...props}:any)=><button {...props}>{children}</button>,Message:({children}:any)=><p role="alert">{children}</p>}));
jest.mock("webdav/dist/web/index.js", () => ({}));
jest.mock("sse.js", () => ({}));
jest.mock("../../../assets/lib/kookit.min", () => ({}));

describe("Direct reader actions", () => {
  let container: HTMLDivElement, root: Root, props: any, position: any;
  let fullscreen: Element | null;
  let readerStyle: HTMLStyleElement;
  beforeEach(async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    await localforage.setDriver(localforage.LOCALSTORAGE);
    await localforage.clear();
    position = { chapterDocIndex: "2", chapterTitle: "第二章", page: "3", percentage: "0.2", text: "当前页" };
    const callbacks = { base: { "page-changed": [] as Function[] } };
    props = {
      currentBook: { key: "action-book", format: "EPUB" },
      htmlBook: { key: "action-book", rendition: {
        callbacks,
        on: (event: string, callback: Function) => callbacks.base["page-changed"].push(callback),
        getPosition: () => ({ ...position }),
        getProgress: async () => ({ currentPage: 3, totalPage: 8 }),
        visibleText: async () => ["当前页"],
      } },
      bookmarks: [], currentDuration: 120, readerMode: "double", t: (s: string) => s,
      handleFetchBookmarks: () => {}, handleShowBookmark: () => {},
    };
    fullscreen = null;
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fullscreen });
    document.documentElement.requestFullscreen = async () => {
      fullscreen = document.documentElement;
      document.dispatchEvent(new Event("fullscreenchange"));
    };
    document.exitFullscreen = async () => {
      fullscreen = null;
      document.dispatchEvent(new Event("fullscreenchange"));
    };
    container = document.createElement("div"); document.body.append(container); root = createRoot(container);
    readerStyle = document.createElement("style");
    readerStyle.textContent = readCssWithImports(path.join(__dirname, "../../../pages/reader/index.css"));
    document.head.append(readerStyle);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); readerStyle.remove(); });
  async function mount(variant: string) {
    await act(async () => { root.render(<MemoryRouter><OperationPanel {...props} variant={variant} /></MemoryRouter>); });
  }
  async function pageChanged() {
    await act(async () => { for (const callback of props.htmlBook.rendition.callbacks.base["page-changed"]) await callback(); });
  }
  it("keeps the bookmark command visibly discoverable in the header", async () => {
    await mount("bookmark");
    const button = container.querySelector("button")!;
    expect(getComputedStyle(button.querySelector("svg")!).opacity).not.toBe("0");
    expect(getComputedStyle(button).visibility).not.toBe("hidden");
    expect(getComputedStyle(button).pointerEvents).not.toBe("none");
    expect(button.tabIndex).toBe(0);
    await act(async () => { button.click(); });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(getComputedStyle(button.querySelector("svg")!).opacity).not.toBe("0");
  });

  it("keeps the visible bookmark command keyboard-focusable and labelled", async () => {
    await mount("bookmark");
    const button = container.querySelector("button")!;
    const glyph = button.querySelector("svg")!;
    expect(getComputedStyle(glyph).opacity).not.toBe("0");
    button.focus();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-label")).toBe("添加书签");
    button.blur();
    expect(document.activeElement).not.toBe(button);
    expect(getComputedStyle(glyph).opacity).not.toBe("0");
  });

  it("toggles a bookmark at the live position, not the previously saved page", async () => {
    ConfigService.setObjectConfig("action-book", { ...position, page: "1" }, "recordLocation");
    await mount("bookmark");
    const button = container.querySelector('button[aria-label="添加书签"]') as HTMLButtonElement;
    expect(button).not.toBeNull();
    await act(async () => { button.click(); });
    const stored = await DatabaseService.getRecordsByBookKey("action-book", "bookmarks");
    expect(stored).toHaveLength(1);
    expect(JSON.parse(stored[0].cfi).page).toBe("3");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("aria-label")).toBe("取消书签");
    await act(async () => { button.click(); });
    expect(await DatabaseService.getRecordsByBookKey("action-book", "bookmarks")).toHaveLength(0);
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });
  it("restores the ribbon on reopen and updates it on paging and bookmark-list deletion", async () => {
    await DatabaseService.saveRecord({ key: "saved", bookKey: "action-book", cfi: JSON.stringify(position), percentage: "0.2" }, "bookmarks");
    await mount("bookmark");
    const button = container.querySelector("button")!;
    expect(button.getAttribute("aria-pressed")).toBe("true");
    position = { ...position, page: "4", percentage: "0.3" };
    await pageChanged();
    expect(button.getAttribute("aria-pressed")).toBe("false");
    position = { ...position, page: "3", percentage: "0.2", text: "摘录文字变化不应影响位置" };
    await pageChanged();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    await DatabaseService.deleteRecord("saved", "bookmarks");
    props = { ...props, bookmarks: [] };
    await mount("bookmark");
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });
  it("does not mistake the same page number in another chapter for a bookmark", async () => {
    await DatabaseService.saveRecord({ key: "other", bookKey: "action-book", cfi: JSON.stringify({ ...position, chapterDocIndex: "1" }) }, "bookmarks");
    await mount("bookmark");
    expect(container.querySelector("button")?.getAttribute("aria-pressed")).toBe("false");
  });
  it("ignores rapid repeated clicks and removes only its own paging listener", async () => {
    const listeners = props.htmlBook.rendition.callbacks.base["page-changed"];
    const unrelated = () => {};
    listeners.push(unrelated);
    await mount("bookmark");
    expect(listeners).toHaveLength(2);
    const button = container.querySelector("button") as HTMLButtonElement;
    await act(async () => { button.click(); button.click(); });
    expect(await DatabaseService.getRecordsByBookKey("action-book", "bookmarks")).toHaveLength(1);
    await act(async () => { root.render(<div />); });
    expect(listeners).toEqual([unrelated]);
  });

  it("switches fullscreen directly and follows Escape/fullscreenchange", async () => {
    await mount("fullscreen");
    const button = container.querySelector('button[aria-label="全屏"]') as HTMLButtonElement;
    expect(button).not.toBeNull();
    await act(async () => { button.click(); });
    expect(fullscreen).toBe(document.documentElement);
    expect(button.getAttribute("aria-label")).toBe("退出全屏");
    await act(async () => { document.exitFullscreen(); });
    expect(button.getAttribute("aria-label")).toBe("全屏");
    await act(async () => { button.click(); });
    await act(async () => { button.click(); });
    expect(fullscreen).toBeNull();
  });
  it("shows reading statistics without the old duplicate action buttons", async () => {
    await mount("stats");
    expect(container.querySelector('[aria-label="阅读统计"]')).not.toBeNull();
    expect(container.querySelectorAll("dl > div")).toHaveLength(2);
    expect(container.textContent).toContain("本次阅读");
    expect(container.textContent).toContain("预计剩余");
    expect(container.querySelector('[role="button"],button')).toBeNull();
  });
});
