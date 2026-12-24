import Reader from "./component";
import { ReaderChrome } from "../../reader-ui/reader/ReaderChrome";
import React from "react";
import {AppearanceProvider} from "../../reader-ui/theme/AppearanceProvider";
import { renderToStaticMarkup } from "react-dom/server";

declare const jest: any;
declare const describe: any;
declare const it: any;
declare const expect: any;

jest.mock("../../reader-ui/reader/ReaderPanel",()=>({ReaderPanel:({label,children,rail}:any)=><section role="dialog" aria-label={label} data-testid="reader-owned-drawer">{children}{rail}</section>}));
jest.mock("../../reader-ui/reader/SpeechWorkspace",()=>({SpeechWorkspace:({open,children}:any)=>open?<section aria-label="朗读">{children}</section>:null}));
jest.mock("../../reader-ui/reader/ReaderPaperThemeSync",()=>({ReaderPaperThemeSync:()=>null}));
jest.mock("../../reader-ui/primitives/Controls",()=>({Button:({children,variant,...props}:any)=><button {...props}>{children}</button>,Message:({children}:any)=><p role="alert">{children}</p>}));
jest.mock("./ReaderOverlayPortal", () => ({__esModule: true, default: ({children}: any) => children}));
jest.mock("../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getReaderConfig: () => "",
    getAllListConfig: () => [],
    getObjectConfig: (_key: string, _name: string, fallback: unknown) => fallback,
    setObjectConfig: require("@jest/globals").jest.fn(),
  },
  ReadingTimeUtil: class {
    start = () => undefined;
    stop = () => undefined;
    getTotalSeconds = () => 0;
  },
}));
jest.mock("../../containers/panels/settingPanel", () => () => null);
jest.mock("../../containers/panels/navigationPanel", () => () => null);
jest.mock("../../containers/panels/operationPanel", () => () => null);
jest.mock("../../containers/panels/progressPanel", () => () => null);
jest.mock("../../containers/viewer", () => () => null);
jest.mock("react-tooltip", () => ({ Tooltip: () => null }));
jest.mock("react-hot-toast", () => ({ Toaster: () => null }));
jest.mock("../../components/dialogs/convertDialog", () => () => null);
jest.mock("../../components/dialogs/pdfCropDialog", () => () => null);
jest.mock("../../components/dialogs/settingDialog", () => () => null);
jest.mock("../../components/dialogs/speechDialog", () => () => null);
jest.mock("../../components/dialogs/annotationDialog", () => () => null);
jest.mock("../../components/dialogs/popupOptionDialog", () => () => null);
jest.mock("../../components/popups/popupAssist", () => () => null);
jest.mock("../../utils/storage/databaseService", () => ({
  getRecord: () => Promise.resolve(null),
}));
jest.mock("../../utils/reader/discordRPC", () => ({
  updateDiscordPresence: () => undefined,
  clearDiscordPresence: () => undefined,
}));
jest.mock("../../utils/reader/mouseEvent", () => ({
  READER_CENTER_OPEN_AI_EVENT: "reader-center:open-ai",
  READING_PANEL_TOGGLE_EVENT: "reader-center:toggle-panels",
  NAV_TAB_SELECT_EVENT: "reader-center:select-nav",
  NAV_TAB_TOGGLE_EVENT: "reader-center:toggle-nav",
}));
jest.mock("../../utils/common", () => ({
  throttle: (callback: (...args: unknown[]) => unknown) => callback,
}));

describe("Reader panel visibility", () => {
  const createReader = (
    overrides: Record<string, unknown> = {}
  ) => {
    const rendition = {
      prev: jest.fn().mockResolvedValue(undefined),
      next: jest.fn().mockResolvedValue(undefined),
      getPosition: jest.fn().mockReturnValue({}),
      applyAnnotationConfig: jest.fn(),
    };
    const reader = new (Reader as any)({
      isNavLocked: false,
      isSettingLocked: false,
      isOpenMenu: false,
      menuMode: "menu",
      isSettingOpen: false,
      isSpeechOpen: false,
      isConvertOpen: false,
      isPdfCropOpen: false,
      isAnnotationOpen: false,
      isOpenPopupOptionDialog: false,
      currentBook: {
        key: "book-1",
        name: "测试书名",
        format: "EPUB",
        description: "",
      },
      htmlBook: { key: "book-1", rendition },
      currentChapter: "序",
      readerMode: "double",
      handleSpeechDialog: jest.fn(),
      handleSetting: jest.fn(),
      handleConvertDialog: jest.fn(),
      handlePdfCropDialog: jest.fn(),
      handleAnnotationDialog: jest.fn(),
      handleFetchBooks: jest.fn(),
      handleFetchPercentage: jest.fn(),
      handleReaderMode: jest.fn(),
      handleReadingBook: jest.fn(),
      handleBackgroundColor: jest.fn(),
      handleOpenMenu: jest.fn(),
      handleMenuMode: jest.fn(),
      handleScale: jest.fn(),
      renderBookFunc: jest.fn(),
      ...overrides,
    });
    reader.setState = (
      nextState: Record<string, unknown>,
      callback?: () => void
    ) => {
      reader.state = { ...reader.state, ...nextState };
      callback?.();
    };
    return reader;
  };

  it("keeps chapters and notes open together for wide EPUBs, and uses one drawer on narrow screens", () => {
    const originalWidth = window.innerWidth;
    try {
      window.innerWidth = 1440;
      const reader = createReader();
      reader.handleReadingMenuItem("contents");
      reader.handleReadingMenuItem("notes");
      const markup = () => renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
      expect(markup()).toContain('aria-label="章节目录面板"');
      expect(markup()).toContain('aria-label="读书笔记面板"');
      reader.handleReadingSurfaceClick();
      expect(markup()).toContain('aria-label="读书笔记面板"');
      window.innerWidth = 640;
      expect(markup()).not.toContain('aria-label="章节目录面板"');
      expect(markup()).toContain('data-testid="reader-owned-drawer"');
    } finally {
      window.innerWidth = originalWidth;
    }
  });

  it("puts the chapter toggle on the left and keeps one entry for the inspector", async () => {
    const originalWidth = window.innerWidth;
    try {
      window.innerWidth = 1440;
      const reader = createReader();
      const dom = document.createElement("div");
      dom.innerHTML = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
      const header = dom.querySelector('header')!;
      const back = header.querySelector('[aria-label="回到书库"]')!;
      expect(back.nextElementSibling?.getAttribute('aria-label')).toBe('目录');
      expect(header.querySelector('[aria-label="AI 问书"]')).toBeNull();
      expect(header.querySelector('[aria-label="笔记"]')).not.toBeNull();
    } finally {
      window.innerWidth = originalWidth;
    }
  });

  it("renders a single tool surface without a repeated toolbar", () => {
    const reader = createReader();
    reader.handleReadingMenuItem("appearance");
    const markup = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    const container = document.createElement("div");
    container.innerHTML = markup;
    expect(container.querySelector('[aria-label="字体与排版"] [aria-label="阅读工具栏"]')).toBeNull();
  });

  it("starts with every auxiliary panel closed", () => {
    const reader = createReader({
      isNavLocked: true,
      isSettingLocked: true,
    });

    expect(reader.state.isOpenLeftPanel).toBe(false);
    expect(reader.state.isOpenRightPanel).toBe(false);
    expect(reader.state.isOpenTopPanel).toBe(false);
    expect(reader.state.isOpenBottomPanel).toBe(false);
    expect(reader.state.isProgressExpanded).toBe(false);
  });

  it("opens only the requested panel", () => {
    const reader = createReader();
    reader.state = {
      ...reader.state,
      isOpenLeftPanel: true,
      isOpenRightPanel: true,
      isOpenTopPanel: true,
      isOpenBottomPanel: true,
    };

    reader.handleEnterReader("right");

    expect(reader.state.isOpenLeftPanel).toBe(false);
    expect(reader.state.isOpenRightPanel).toBe(true);
    expect(reader.state.isOpenTopPanel).toBe(false);
    expect(reader.state.isOpenBottomPanel).toBe(false);
  });

  it("lets a legacy left-panel close event close Notes instead of reopening Contents", () => {
    const reader = createReader();
    reader.state = {
      ...reader.state,
      isReadingMenuOpen: true,
      activeReadingMenuItem: "notes",
      isOpenLeftPanel: true,
    };

    reader.handleReadingPanelToggle({
      detail: { position: "left" },
    } as CustomEvent);

    expect(reader.state.activeReadingMenuItem).toBeNull();
    expect(reader.state.isOpenLeftPanel).toBe(false);
  });

  it("lets a legacy right-panel close event hide Speech without ending playback", () => {
    const handleSpeechDialog = jest.fn();
    const reader = createReader({ isSpeechOpen: true, handleSpeechDialog });
    reader.state = {
      ...reader.state,
      isReadingMenuOpen: true,
      activeReadingMenuItem: "speech",
      isOpenRightPanel: true,
    };

    reader.handleReadingPanelToggle({
      detail: { position: "right" },
    } as CustomEvent);

    expect(handleSpeechDialog).not.toHaveBeenCalledWith(false);
    expect(reader.state.activeReadingMenuItem).toBeNull();
    expect(reader.state.isOpenRightPanel).toBe(false);
  });

  it("closes an open panel even when an old lock setting exists", () => {
    const reader = createReader({ isSettingLocked: true });
    reader.state = {
      ...reader.state,
      isReadingMenuOpen: true,
      activeReadingMenuItem: "appearance",
      isOpenRightPanel: true,
    };

    reader.handleReadingPanelToggle({
      detail: { position: "right" },
    } as CustomEvent);

    expect(reader.state.isOpenRightPanel).toBe(false);
  });

  it("closes the top operation panel after the pointer leaves", () => {
    const reader = createReader();

    reader.handleLeaveReader("top");

    expect(reader.state.isOpenTopPanel).toBe(false);
  });


  it("routes contents and notes through the same navigation drawer state", () => {
    const reader = createReader();

    reader.handleReadingMenuItem("contents");
    expect(reader.state.activeReadingMenuItem).toBe("contents");
    expect(reader.state.isOpenLeftPanel).toBe(true);

    reader.handleReadingMenuItem("notes");
    expect(reader.state.activeReadingMenuItem).toBe("notes");
    expect(reader.state.isOpenLeftPanel).toBe(true);
    expect(reader.state.isOpenRightPanel).toBe(false);
    expect(reader.state.isOpenBottomPanel).toBe(false);
    expect(reader.state.isOpenTopPanel).toBe(false);
  });

  it("expanding passive progress closes the active context panel", () => {
    const reader = createReader();

    reader.handleReadingMenuItem("appearance");
    reader.handleProgressToggle();

    expect(reader.state.activeReadingMenuItem).toBeNull();
    expect(reader.state.isProgressExpanded).toBe(true);
    expect(reader.state.isOpenRightPanel).toBe(false);
    expect(reader.state.isOpenLeftPanel).toBe(false);
    expect(reader.state.isOpenBottomPanel).toBe(false);
    expect(reader.state.isOpenTopPanel).toBe(false);
  });

  it("closes reader chrome when the highlight-note editor opens", () => {
    const reader = createReader();
    reader.state = {
      ...reader.state,
      isReadingMenuOpen: true,
      activeReadingMenuItem: "notes",
      isOpenLeftPanel: true,
    };
    const prevProps = { ...reader.props, isOpenMenu: false, menuMode: "menu" };
    reader.props = { ...reader.props, isOpenMenu: true, menuMode: "note" };

    reader.componentDidUpdate(prevProps);

    expect(reader.state.isReadingMenuOpen).toBe(false);
    expect(reader.state.isOpenLeftPanel).toBe(false);
  });

  it("keeps the EPUB inspector docked while the highlight editor owns focus", () => {
    const originalWidth = window.innerWidth;
    try {
      window.innerWidth = 1440;
      const reader = createReader();
      reader.handleReadingMenuItem("notes");
      const previous = reader.props;
      reader.props = {...previous, isOpenMenu: true, menuMode: "note"};
      reader.componentDidUpdate(previous);
      const markup = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
      expect(markup).toMatch(/aria-label="读书笔记面板"[^>]+inert=""/);
    } finally {
      window.innerWidth = originalWidth;
    }
  });

  it("does not reopen reader chrome while a blocking popup is open", () => {
    const reader = createReader({ isOpenMenu: true, menuMode: "note" });

    reader.handleReadingSurfaceClick();

    expect(reader.state.isReadingMenuOpen).toBe(false);
  });

  it("dismisses the selection toolbar when the reader surface is pressed", () => {
    const handleOpenMenu = jest.fn();
    const handleMenuMode = jest.fn();
    const reader = createReader({
      isOpenMenu: true,
      menuMode: "menu",
      handleOpenMenu,
      handleMenuMode,
    });

    reader.handleReadingSurfacePointerDown?.();

    expect(handleOpenMenu).toHaveBeenCalledWith(false);
    expect(handleMenuMode).toHaveBeenCalledWith("");
  });

  it("closes speech and reader chrome when the full settings dialog opens", () => {
    const handleSpeechDialog = jest.fn();
    const reader = createReader({
      isSettingOpen: true,
      isSpeechOpen: true,
      handleSpeechDialog,
    });
    reader.state = {
      ...reader.state,
      isReadingMenuOpen: true,
      activeReadingMenuItem: "more",
      isOpenTopPanel: true,
    };

    reader.componentDidUpdate({
      ...reader.props,
      isSettingOpen: false,
    });

    expect(handleSpeechDialog).not.toHaveBeenCalledWith(false);
    expect(reader.state.isReadingMenuOpen).toBe(false);
    expect(reader.state.isOpenTopPanel).toBe(false);
  });

  it("closes full settings before opening speech", () => {
    const handleSetting = jest.fn();
    const handleSpeechDialog = jest.fn();
    const reader = createReader({
      isSettingOpen: true,
      handleSetting,
      handleSpeechDialog,
    });

    reader.handleSpeechToggle();

    expect(handleSetting).toHaveBeenCalledWith(false);
    expect(handleSpeechDialog).toHaveBeenCalledWith(true);
    expect(reader.state.activeReadingMenuItem).toBe("speech");
    expect(reader.state.isProgressExpanded).toBe(false);
  });

  it("renders the book header and explicit page controls", () => {
    const reader = createReader();
    const markup = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);

    expect(markup).toContain("<header");
    expect(markup).toContain("测试书名");
    expect(markup).toContain('aria-label="上一页"');
    expect(markup).toContain('aria-label="下一页"');
  });

  it("uses the actual paper color instead of a legacy derived frame tint",()=>{
    const reader=createReader();reader.props.backgroundColor='#1e1e20';
    expect(reader.render().props.style['--reader-center-page-background']).toBe('#1e1e20');
  });

  it("reserves a content-safe area above the page controls", () => {
    const reader = createReader();
    const rendered = reader.render() as any;
    const style = rendered.props.style as Record<string, string>;

    expect(style["--reader-center-page-inline-inset"]).toBe("80px");
    expect(style["--reader-center-page-top-inset"]).toBe("56px");
    expect(style["--reader-center-page-bottom-inset"]).toBe("68px");
  });

  it("keeps library beside the title and all six reading panel actions", () => {
    const reader = createReader();
    const dom = document.createElement("div");
    dom.innerHTML = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('header button[aria-label="回到书库"]')).not.toBeNull();
    const nav = dom.querySelector('[role="toolbar"][aria-label="阅读工具栏"]')!;
    expect(nav.querySelector('button[aria-label="回到书架"]')).toBeNull();
    expect(nav.querySelector('button[aria-label="朗读"]')).not.toBeNull();
    expect(nav.querySelector('button[aria-label="AI 问书"]')).not.toBeNull();
    expect(dom.querySelector('header button[aria-label="更多"]')).toBeNull();
    expect(nav.getAttribute("orientation")).toBe("vertical");
    expect(nav.querySelector('button[aria-label="字体与排版"]')).not.toBeNull();
  });

  it("keeps bookmark and direct compact fullscreen in the header", () => {
    const reader=createReader();
    const chrome=reader.render().props.children.find((child:any)=>child?.type===ReaderChrome);
    expect(chrome.props.bookmark.props.variant).toBe("bookmark");
    const moreTools=reader.renderAdvancedTools().props.children.flat().filter(Boolean);
    expect(chrome.props.fullscreen.props.variant).toBe("fullscreen");
    expect(chrome.props.fullscreen.props.compact).toBe(true);
    expect(moreTools.some((child:any)=>child?.props?.variant==="fullscreen")).toBe(false);
  });
  it("opens the existing speech service through the new toolbar callback",()=>{
    const reader=createReader();
    const chrome=reader.render().props.children.find((child:any)=>child?.type===ReaderChrome);
    chrome.props.onSelect("speech",null);
    expect(reader.props.handleSpeechDialog).toHaveBeenCalledWith(true);
  });
  it("exposes the current playback state on the speech command",()=>{
    const reader=createReader({isSpeechOpen:true});
    reader.state={...reader.state,readerCenterPlaybackState:"playing"};
    const dom=document.createElement("div");dom.innerHTML=renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('button[aria-label="朗读"]')?.getAttribute('title')).toContain("播放中");
  });

  it("keeps zoom, crop, conversion and drawing accessible in More", () => {
    const reader = createReader({ readerMode: "scroll", currentBook: { key: "book-1", format: "PDF", description: "scanned" } });
    const tools = reader.renderAdvancedTools().props.children.flat().filter(Boolean);
    const buttons = tools.filter((child: any) => child.type === "button");
    const labels = buttons.map((child: any) => child.props.children[1].props.children);
    expect(labels).toEqual(["返回书架", "裁剪", "转文字", "PDF 标注"]);
    for (const button of buttons.filter((_: any, index: number) => index > 0)) {
      button.props.onClick();
    }
    expect(reader.props.handlePdfCropDialog).toHaveBeenCalledWith(true);
    expect(reader.props.handleConvertDialog).toHaveBeenCalledWith(true);
    expect(reader.props.handleAnnotationDialog).toHaveBeenCalledWith(true);
    expect(reader.props.htmlBook.rendition.applyAnnotationConfig).toHaveBeenCalledWith({ isDrawing: "yes" });
    const dom = document.createElement("div");
    dom.innerHTML = renderToStaticMarkup(reader.renderAdvancedTools());
    expect(dom.querySelector('input[type="range"]')).not.toBeNull();
  });

  it("updates the chapter label without replacing the book title", () => {
    const reader = createReader();
    const dom = document.createElement("div");
    dom.innerHTML = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('[aria-label="当前章节"]')?.textContent).toBe("序");
    reader.props = { ...reader.props, currentChapter: "第四章 产品创新——价值组合" };
    dom.innerHTML = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('[aria-label="当前章节"]')?.textContent).toBe("第四章 产品创新——价值组合");
    expect(dom.querySelector("header")?.textContent).toContain("测试书名");
  });

  it("does not show a previous book's chapter while the next book loads", () => {
    const reader = createReader({ currentBook: { key: "book-2", name: "另一本书", format: "EPUB" } });
    const dom = document.createElement("div");
    dom.innerHTML = renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('[aria-label="当前章节"]')?.textContent ?? "").toBe("");
  });

  it("saves the reading position before returning to the local bookshelf", () => {
    const { ConfigService } = require("../../assets/lib/kookit-extra-browser.min");
    const reader = createReader();
    const position = { chapterTitle: "序", page: 3 };
    reader.props.htmlBook.rendition.getPosition.mockReturnValue(position);
    const events: string[] = [];
    ConfigService.setObjectConfig.mockImplementation((key: string, value: unknown, name: string) => {
      expect({ key, value, name }).toEqual({ key: "book-1", value: position, name: "recordLocation" });
      events.push("saved");
    });
    const post = jest.spyOn(window, "postMessage").mockImplementation((message: any) => {
      expect(message).toEqual({ type: "reader-center:navigate-library" });
      events.push("navigate");
    });
    const chrome=reader.render().props.children.find((child:any)=>child?.type===ReaderChrome);
    chrome.props.onBack();
    expect(events).toEqual(["saved", "navigate"]);
    post.mockRestore();
    ConfigService.setObjectConfig.mockReset();
  });

  it("keeps the contents dock on wide windows and uses the shared panel on narrow windows", () => {
    const originalWidth = window.innerWidth;
    try {
      for (const width of [1600,1180,720]) {
        Object.defineProperty(window,"innerWidth",{configurable:true,value:width});
        const reader=createReader();reader.handleReadingMenuItem("contents");
        const dom=document.createElement("div");
        dom.innerHTML=renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
        const locator = width >= 1040 ? '[aria-label="章节目录面板"]' : '[data-testid="reader-owned-drawer"][aria-label="目录"]';
        expect(dom.querySelector(locator)).not.toBeNull();
        expect(dom.querySelector(".reader-center-context-panel")).toBeNull();
      }
    } finally {
      Object.defineProperty(window,"innerWidth",{configurable:true,value:originalWidth});
    }
  });

  it("uses the app-owned Drawer for appearance rather than the legacy portal shell",()=>{
    const reader=createReader();reader.handleReadingMenuItem("appearance");
    const dom=document.createElement("div");dom.innerHTML=renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('[data-testid="reader-owned-drawer"]')?.getAttribute('aria-label')).toBe('字体与排版');
    expect(dom.querySelector('.reader-center-context-panel--appearance')).toBeNull();
    expect(dom.querySelector('.reader-center-context-scrim')).toBeNull();
  });
  it("closes drawer and sheet through one semantic path and restores trigger focus", () => {
    const reader = createReader();
    const trigger = document.createElement("button");
    const focus = jest.spyOn(trigger, "focus");
    (reader.handleReadingMenuItem as any)("appearance", trigger);

    reader.closeReaderContextPanel();

    expect(reader.state.activeReadingMenuItem).toBeNull();
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("Escape closes the context surface and restores its Quick Rail trigger", () => {
    const reader = createReader();
    const trigger = document.createElement("button");
    const focus = jest.spyOn(trigger, "focus");
    (reader.handleReadingMenuItem as any)("notes", trigger);

    reader.handleReaderKeyDown({ key: "Escape" } as KeyboardEvent);

    expect(reader.state.activeReadingMenuItem).toBeNull();
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("uses the current paper color verbatim and assigns stage paint to app tokens", () => {
    const reader = createReader({
      backgroundColor: "rgba(197, 231, 207,1)",
    });
    const rendered = reader.render() as any;
    const style = rendered.props.style as Record<string, string>;

    expect(style["--reader-center-page-background"]).toBe("rgba(197, 231, 207,1)");
    expect(style["--reader-center-stage-background"]).toBe("var(--ui-canvas)");
  });

  it("opens requested navigation tabs from shortcuts even when the drawer was unmounted",()=>{
    const reader=createReader();
    reader.handleNavigationRequest(new CustomEvent('select',{detail:{tab:'bookmarks'}}));
    expect(reader.state.activeReadingMenuItem).toBe('contents');
    expect(reader.state.readerNavigationTab).toBe('bookmarks');
    reader.handleNavigationRequest(new CustomEvent('select',{detail:{tab:'search',keyword:'选中的原文',run:true}}));
    expect(reader.state.readerSearchRequest).toMatchObject({keyword:'选中的原文',run:true});
    reader.handleNavigationToggle(new CustomEvent('toggle',{detail:{tab:'notes'}}));
    expect(reader.state.activeReadingMenuItem).toBe('notes');
    expect(reader.state.readerNavigationTab).toBe('notes');
    reader.handleNavigationToggle(new CustomEvent('toggle',{detail:{tab:'notes'}}));
    expect(reader.state.activeReadingMenuItem).toBeNull();
    reader.handleNavigationRequest(new CustomEvent('select',{detail:{tab:'invalid'}}));
    expect(reader.state.activeReadingMenuItem).toBeNull();
  });
  it("uses the independent drawer for directory and notes and passes the requested tab",()=>{
    const reader=createReader();reader.handleReadingMenuItem('notes');
    const dom=document.createElement('div');dom.innerHTML=renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('[data-testid="reader-owned-drawer"]')).not.toBeNull();
    expect(dom.querySelector('.reader-center-context-panel--notes')).toBeNull();
    expect(reader.state.readerNavigationTab).toBe('notes');
  });

  it("owns the AI reading drawer instead of the legacy context surface",()=>{
    const reader=createReader();reader.state.activeReadingMenuItem='ai';
    const dom=document.createElement('div');dom.innerHTML=renderToStaticMarkup(<AppearanceProvider>{reader.render()}</AppearanceProvider>);
    expect(dom.querySelector('[data-testid="reader-owned-drawer"][aria-label="AI 问书"]')).not.toBeNull();
    expect(dom.querySelector('.reader-center-context-panel--ai')).toBeNull();
  });

});
