import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import RecentReadingOverview, { RecentReadingItem } from "./RecentReadingOverview";
declare const describe: any, it: any, expect: any, jest: any, beforeEach: any, afterEach: any;

describe("Bookshelf reading overview", () => {
  let container: HTMLDivElement, root: Root, onOpen: any;
  const item = (key: string): RecentReadingItem => ({ book: { key, name: `书名 ${key}`, author: "作者" } as any, cover: "", progress: 0, chapter: "第一章" });
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div"); document.body.append(container); root = createRoot(container); onOpen = jest.fn();
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });
  function render(items: RecentReadingItem[], extra: any = {}) { act(() => root.render(<RecentReadingOverview items={items} onOpen={onOpen} {...extra} />)); }
  it("shows useful empty history without fake books or progress", () => {
    render([]); expect(container.textContent).toContain("还没有阅读记录"); expect(container.querySelector("progress")).toBeNull(); expect(container.querySelector(".ros-reading-recent")).toBeNull();
  });
  it("opens the recorded primary book through the supplied callback", () => {
    const book = item("a"); render([book]); const button = container.querySelector("button")!; button.focus(); expect(document.activeElement).toBe(button); act(() => button.click()); expect(onOpen).toHaveBeenCalledWith(book.book); expect(container.querySelector("progress")?.value).toBe(0);
  });
  it("keeps the primary book out of the recent grid in 2 and 4 item states", () => {
    render([item("a"), item("b")]); expect(container.querySelectorAll(".ros-reading-recent-book")).toHaveLength(1);
    render([item("a"), item("b"), item("c"), item("d")]); const recent = container.querySelectorAll(".ros-reading-recent-book"); expect(recent).toHaveLength(3); expect(recent[0].getAttribute("aria-label")).toBe("继续阅读：书名 b"); act(() => (recent[0] as HTMLButtonElement).click()); expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ key: "b" }));
  });
  it("keeps missing covers readable and handles a broken image", () => {
    render([item("a")]); expect(container.querySelector(".ros-reading-cover--empty")?.textContent).toBe("书名 a");
    render([{ ...item("a"), cover: "missing.png" }]); act(() => container.querySelector("img")!.dispatchEvent(new Event("error"))); expect(container.querySelector(".ros-reading-cover--empty")?.textContent).toBe("书名 a");
  });
  it("announces loading and supports retry without inventing data", () => {
    render([], { loading: true }); expect(container.querySelector('[role="status"]')).not.toBeNull(); const onRetry = jest.fn(); render([], { error: "无法读取", onRetry }); expect(container.querySelector('[role="alert"]')?.textContent).toContain("无法读取"); act(() => container.querySelector("button")!.click()); expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it("omits unavailable chapter and labels unknown progress", () => {
    render([{ ...item("a"), progress: null, chapter: "" }]); expect(container.querySelector("progress")).toBeNull(); expect(container.textContent).toContain("进度暂不可用"); expect(container.querySelector(".ros-reading-chapter")).toBeNull();
  });
});
