import {
  getReaderChromeStateAfterSurfaceClick,
  getReaderChromeStateForMenuItem,
  doesReaderMenuItemUsePanelPosition,
  isBlockingReaderPopupOpen,
} from "./readerChrome";
import * as readerChrome from "./readerChrome";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("reader chrome priority", () => {
  it("treats selection/editor popups as blocking reader chrome", () => {
    for (const mode of ["note", "dict", "trans", "assistant"]) {
      expect(isBlockingReaderPopupOpen(true, mode)).toBe(true);
    }
    expect(isBlockingReaderPopupOpen(false, "note")).toBe(false);
    expect(isBlockingReaderPopupOpen(true, "menu")).toBe(false);
  });

  it("routes semantic context items through one-open-at-a-time compatibility slots", () => {
    expect(getReaderChromeStateForMenuItem("more")).toMatchObject({
      isReadingMenuOpen: true,
      activeReadingMenuItem: "more",
      isOpenTopPanel: true,
    });
    expect(getReaderChromeStateForMenuItem("ai")).toMatchObject({
      activeReadingMenuItem: "ai",
      isOpenRightPanel: true,
      isOpenLeftPanel: false,
      isOpenTopPanel: false,
      isOpenBottomPanel: false,
    });
    expect(getReaderChromeStateForMenuItem("speech")).toMatchObject({
      activeReadingMenuItem: "speech",
      isOpenRightPanel: true,
      isOpenLeftPanel: false,
      isOpenTopPanel: false,
      isOpenBottomPanel: false,
    });
  });

  it("matches legacy panel close events to every semantic item in that panel slot", () => {
    expect(doesReaderMenuItemUsePanelPosition("contents", "left")).toBe(true);
    expect(doesReaderMenuItemUsePanelPosition("notes", "left")).toBe(true);
    expect(doesReaderMenuItemUsePanelPosition("ai", "right")).toBe(true);
    expect(doesReaderMenuItemUsePanelPosition("speech", "right")).toBe(true);
    expect(doesReaderMenuItemUsePanelPosition("appearance", "right")).toBe(true);
    expect(doesReaderMenuItemUsePanelPosition("more", "top")).toBe(true);
    expect(doesReaderMenuItemUsePanelPosition("notes", "right")).toBe(false);
  });

  it("keeps the persistent toolbar available after the reading surface closes a panel", () => {
    expect(
      getReaderChromeStateAfterSurfaceClick({
        isReadingMenuOpen: true,
        activeReadingMenuItem: "appearance",
        isOpenLeftPanel: false,
        isOpenRightPanel: true,
        isOpenTopPanel: false,
        isOpenBottomPanel: false,
      })
    ).toMatchObject({
      isReadingMenuOpen: true,
      activeReadingMenuItem: null,
      isOpenLeftPanel: false,
      isOpenRightPanel: false,
      isOpenTopPanel: false,
      isOpenBottomPanel: false,
    });
  });

  it("matches the WeRead shell proportions at desktop and collapses safely in narrow panes", () => {
    const getReaderShellMetrics = (readerChrome as any).getReaderShellMetrics;
    expect(typeof getReaderShellMetrics).toBe("function");

    expect(getReaderShellMetrics(1920, 918)).toEqual({
      inlineMargin: 190,
      topMargin: 72,
      bottomMargin: 56,
      toolbarRight: 110,
      pageInlineInset: 80,
      pageTopInset: 56,
      pageBottomInset: 68,
    });
    expect(getReaderShellMetrics(700, 600)).toEqual({
      inlineMargin: 56,
      topMargin: 44,
      bottomMargin: 12,
      toolbarRight: 6,
      pageInlineInset: 8,
      pageTopInset: 40,
      pageBottomInset: 56,
    });
  });

  it("queues a render request made while the reader is locked", () => {
    const createReaderRenderGate = (readerChrome as any)
      .createReaderRenderGate;
    expect(typeof createReaderRenderGate).toBe("function");

    const gate = createReaderRenderGate();
    expect(gate.deferIfLocked()).toBe(false);
    gate.lock();
    expect(gate.deferIfLocked()).toBe(true);
    expect(gate.unlock()).toBe(true);
    expect(gate.unlock()).toBe(false);
  });

  it("derives context-panel chrome from the resolved Reader surface", () => {
    const getReaderContextTheme = (readerChrome as any).getReaderContextTheme;
    expect(typeof getReaderContextTheme).toBe("function");

    expect(getReaderContextTheme("rgba(255,255,255,1)")).toMatchObject({
      surface: { pageBackground: "#ffffff", stageBackground: "#f1f2f4" },
      panel: { colorScheme: "light" },
    });
    expect(getReaderContextTheme("rgba(44,47,49,1)")).toMatchObject({
      surface: { pageBackground: "#252728", stageBackground: "#1e2021" },
      panel: { colorScheme: "dark" },
    });
  });

  it("keeps the utility panel readable independently from the page theme", () => {
    const getReaderPanelTheme = (readerChrome as any).getReaderPanelTheme;
    expect(typeof getReaderPanelTheme).toBe("function");

    expect(getReaderPanelTheme("#ffffff")).toMatchObject({
      backgroundColor: "rgba(250, 250, 248, 0.98)",
      color: "#2f3133",
      colorScheme: "light",
    });
    expect(getReaderPanelTheme("rgb(28, 30, 32)")).toMatchObject({
      backgroundColor: "rgba(31, 32, 34, 0.98)",
      color: "#f2f2f0",
      colorScheme: "dark",
    });
  });

  it("keeps pure-white book artwork seamless in the white reading theme", () => {
    const getReaderSurfaceTheme = (readerChrome as any)
      .getReaderSurfaceTheme;
    expect(typeof getReaderSurfaceTheme).toBe("function");

    expect(getReaderSurfaceTheme("rgba(255,255,255,1)")).toEqual({
      pageBackground: "#ffffff",
      stageBackground: "#f1f2f4",
    });
    expect(getReaderSurfaceTheme("rgba(197, 231, 207,1)")).toEqual({
      pageBackground: "#edf4ee",
      stageBackground: "#e5ebe6",
    });
    expect(getReaderSurfaceTheme("rgba(233, 216, 188,1)")).toEqual({
      pageBackground: "#f4eddf",
      stageBackground: "#ece8e1",
    });
    expect(getReaderSurfaceTheme("rgba(44,47,49,1)")).toEqual({
      pageBackground: "#252728",
      stageBackground: "#1e2021",
    });
  });

  it("keeps a restrained tint for custom light themes", () => {
    const getReaderSurfaceTheme = (readerChrome as any)
      .getReaderSurfaceTheme;

    expect(getReaderSurfaceTheme("#c6d8ee")).toEqual({
      pageBackground: "#f2f5f6",
      stageBackground: "#eef0f4",
    });
  });

  it("binds only one reader-surface toggle when a chapter renders repeatedly", () => {
    const bindReaderSurfaceClick = (readerChrome as any)
      .bindReaderSurfaceClick;
    expect(typeof bindReaderSurfaceClick).toBe("function");

    const chapterDoc = document.implementation.createHTMLDocument("chapter");
    const toggle = jest.fn();
    bindReaderSurfaceClick(chapterDoc, toggle);
    bindReaderSurfaceClick(chapterDoc, toggle);

    chapterDoc.body.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true })
    );

    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it("binds one pointer-down dismissal for selection toolbars", () => {
    const bindReaderSurfacePointerDown = (readerChrome as any)
      .bindReaderSurfacePointerDown;
    expect(typeof bindReaderSurfacePointerDown).toBe("function");

    const chapterDoc = document.implementation.createHTMLDocument("chapter");
    const dismiss = jest.fn();
    bindReaderSurfacePointerDown(chapterDoc, dismiss);
    bindReaderSurfacePointerDown(chapterDoc, dismiss);

    chapterDoc.body.dispatchEvent(
      new MouseEvent("pointerdown", { bubbles: true, cancelable: true })
    );

    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});
