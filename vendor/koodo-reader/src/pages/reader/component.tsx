import {ReadingFooter} from '../../reader-ui/reader/ReadingFooter';
import {transitionBook} from '../../reader-ui/motion/bookTransition';
import { getReaderAppearance } from "../manager/readerAppearance";
import { resolveReaderUiTheme, readSystemPrefersDark } from "../manager/readerUiTheme";
import { observeReaderUiTheme } from "../manager/readerUiTheme";
import React from "react";
import { ReaderChrome } from "../../reader-ui/reader/ReaderChrome";
import { ReaderPaperThemeSync } from "../../reader-ui/reader/ReaderPaperThemeSync";
import { SpeechWorkspace } from "../../reader-ui/reader/SpeechWorkspace";
import { ReaderPanel } from "../../reader-ui/reader/ReaderPanel";
import readerSurface from "../../reader-ui/reader/ReaderSurface.module.css";
import { createReaderEngine } from "../../reader-ui/adapters/readerEngine";
import SettingPanel from "../../containers/panels/settingPanel";
import NavigationPanel from "../../containers/panels/navigationPanel";
import OperationPanel from "../../containers/panels/operationPanel";
import toast, { Toaster } from "react-hot-toast";
import ProgressPanel from "../../containers/panels/progressPanel";
import { ReaderProps, ReaderState } from "./interface";
import {
  CLOSED_READER_CHROME_STATE,
  doesReaderMenuItemUsePanelPosition,
  getReaderChromeStateAfterSurfaceClick,
  getReaderChromeStateForMenuItem,
  getReaderMenuItemForPanelPosition,
  getReaderShellMetrics,
  isBlockingReaderPopupOpen,
} from "./readerChrome";
import {
  ConfigService,
  ReadingTimeUtil,
} from "../../assets/lib/kookit-extra-browser.min";
import Viewer from "../../containers/viewer";
import { Tooltip } from "react-tooltip";
import "./index.css";
import Book from "../../models/Book";
import DatabaseService from "../../utils/storage/databaseService";
import ConvertDialog from "../../components/dialogs/convertDialog";
import PdfCropDialog from "../../components/dialogs/pdfCropDialog";
import { isElectron } from "react-device-detect";
import SettingDialog from "../../components/dialogs/settingDialog";
import SpeechDialog from "../../components/dialogs/speechDialog";
import AnnotationDialog from "../../components/dialogs/annotationDialog";
import PopupOptionDialog from "../../components/dialogs/popupOptionDialog";
import PopupAssist from "../../components/popups/popupAssist";
import {
  updateDiscordPresence,
  clearDiscordPresence,
} from "../../utils/reader/discordRPC";
import {
  READER_CENTER_OPEN_AI_EVENT,
  READING_PANEL_TOGGLE_EVENT,
  NAV_TAB_SELECT_EVENT,
  NAV_TAB_TOGGLE_EVENT,
} from "../../utils/reader/mouseEvent";
import { throttle } from "../../utils/common";
import { postExistingBookAnnotations } from "../../utils/reader/readerCenterAnnotationBridge";
import { READER_CENTER_PREPARE_SUSPEND_EVENT } from "../../utils/reader/readerCenterHostBridge";
import { createReaderCenterSuspendState } from "../../utils/reader/readerCenterSuspend";
import { syncReaderCenterProgress } from "../../utils/reader/readerCenterProgressSync";
import {
  readerCenterPlaybackBridge,
  ReaderCenterPlaybackUiState,
} from "../../utils/reader/readerCenterPlaybackBridge";
declare var window: any;
let isMouseMoving = false;
const PANEL_POSITIONS = ["left", "right", "top", "bottom"] as const;
type PanelPosition = (typeof PANEL_POSITIONS)[number];
const PANEL_ENTER_DELAY = 500;
const PANEL_LEAVE_DELAY = 500;
const enterTimers: Record<string, NodeJS.Timeout | null> = {
  left: null,
  right: null,
  top: null,
  bottom: null,
};
const leaveTimers: Record<string, NodeJS.Timeout | null> = {
  left: null,
  right: null,
  top: null,
  bottom: null,
};
const isEdgeHovering: Record<string, boolean> = {
  left: false,
  right: false,
  top: false,
  bottom: false,
};
const PANEL_OPEN_STATE: Record<
  PanelPosition,
  | "isOpenLeftPanel"
  | "isOpenRightPanel"
  | "isOpenTopPanel"
  | "isOpenBottomPanel"
> = {
  left: "isOpenLeftPanel",
  right: "isOpenRightPanel",
  top: "isOpenTopPanel",
  bottom: "isOpenBottomPanel",
};
const CLOSED_PANEL_STATE = {
  isOpenLeftPanel: false,
  isOpenRightPanel: false,
  isOpenTopPanel: false,
  isOpenBottomPanel: false,
};
const PLAYBACK_STATE_LABEL: Record<ReaderCenterPlaybackUiState, string> = {
  idle: "未开始",
  playing: "播放中",
  paused: "已暂停",
  recovering: "恢复中",
  error: "播放异常",
};
function ReaderDock({ open, blocked, children, ...props }: React.ComponentPropsWithoutRef<'aside'> & {
  open: boolean;
  blocked: boolean;
}) {
  const lastContent = React.useRef<React.ReactNode>(null);
  React.useLayoutEffect(() => {
    if (open) lastContent.current = children;
  }, [open, children]);
  return <aside {...props} data-open={open} {...(!open || blocked ? { inert: '', 'aria-hidden': true } : {})}>
    {open ? children : lastContent.current}
  </aside>;
}

class Reader extends React.Component<ReaderProps, ReaderState> {
  messageTimer!: NodeJS.Timeout;
  tickTimer!: NodeJS.Timeout;
  private autoShowTimer: NodeJS.Timeout | null = null;
  private readerCenterPlaybackUnsubscribe: (() => void) | null = null;
  private readerCenterProgressRendition: any = null;
  private readerCenterProgressListener: (() => void) | null = null;
  private readerContextTrigger: HTMLButtonElement | null = null;
  private handleViewportResize = () => {
    this.setState({
      readerShellMetrics: getReaderShellMetrics(
        window.innerWidth || document.body.clientWidth,
        window.innerHeight || document.body.clientHeight
      ),
    });
  };
  private readingTimeUtil = new ReadingTimeUtil(
    ConfigService,
    isElectron
      ? {
          registerUnloadHandler(callback: () => void): () => void {
            const { ipcRenderer } = (window as any).require("electron");
            // Separate reader window close
            ipcRenderer.on("before-reader-close", callback);
            // In-app tab (WebContentsView) close
            ipcRenderer.on("before-tab-close", callback);
            return () => {
              ipcRenderer.removeListener("before-reader-close", callback);
              ipcRenderer.removeListener("before-tab-close", callback);
            };
          },
          onBeforeClose(): void {
            const { ipcRenderer } = (window as any).require("electron");
            // Reply to whichever close signal is active
            ipcRenderer.send("reader-close-ready");
            ipcRenderer.send("tab-close-ready");
          },
        }
      : {
          registerUnloadHandler(callback: () => void): () => void {
            window.addEventListener("beforeunload", callback);
            return () => window.removeEventListener("beforeunload", callback);
          },
        }
  );
  constructor(props: ReaderProps) {
    super(props);
    this.state = {
      ...CLOSED_READER_CHROME_STATE,
      hoverPanel: "",
      totalDuration: 0,
      currentDuration: 0,
      readerShellMetrics: getReaderShellMetrics(
        window.innerWidth || document.body.clientWidth,
        window.innerHeight || document.body.clientHeight
      ),
      scale: ConfigService.getReaderConfig("scale") || "1",
      isTouch: ConfigService.getReaderConfig("isTouch") === "yes" || !!window.matchMedia?.("(any-pointer: coarse)").matches,
      isPreventTrigger:
        ConfigService.getReaderConfig("isPreventTrigger") === "yes",
      isShowScale: false,
      isNearEdge: false,
      readerCenterPlaybackState: readerCenterPlaybackBridge.getState(),
      isProgressExpanded: false,
      readerNavigationTab: "contents",
      contentsDocked: false,
      contentsDockTab: "contents",
      readerSearchRequest: null,
    };
  }
  private stopThemeObserver: (() => void) | null = null;
  annotationSyncNotice = (event:Event) => {if((event as CustomEvent).detail?.source==='weread')return;if((event as CustomEvent).detail?.bookKey===this.props.currentBook?.key)toast('其他设备的划线已同步，重新打开本书即可显示。',{id:'reader-annotation-sync'});};
  componentDidMount() {
    window.addEventListener('reader-center:annotations-updated',this.annotationSyncNotice);
    window.addEventListener(NAV_TAB_SELECT_EVENT,this.handleNavigationRequest);
    window.addEventListener(NAV_TAB_TOGGLE_EVENT,this.handleNavigationToggle);
    ConfigService.setReaderConfig("appSkin", getReaderAppearance() === "dark" ? "night" : "light");
    this.stopThemeObserver = observeReaderUiTheme(() => this.forceUpdate());
    if (ConfigService.getReaderConfig("isMergeWord") === "yes") {
      document
        .querySelector("body")
        ?.setAttribute("style", "background-color: rgba(0,0,0,0)");
    }

    // Update UI counters every second so the navigation panel still shows
    // live reading-time values, but actual storage writes only happen when
    // a reading session ends (visibility hidden / blur / unmount).
    this.tickTimer = setInterval(() => {
      if (!this.props.currentBook.key) return;
      this.setState((prev) => ({
        totalDuration: prev.totalDuration + 60,
        currentDuration: prev.currentDuration + 60,
      }));
    }, 60000);

    window.addEventListener("beforeunload", function (event) {
      if (!isElectron) {
        ConfigService.setReaderConfig("isFinishWebReading", "yes");
      }
    });
    const handleMouseMove = () => {
      isMouseMoving = true;
      setTimeout(() => {
        isMouseMoving = false;
      }, 100);
    };
    const throttledMouseMove = throttle(handleMouseMove, 100);
    window.addEventListener("mousemove", throttledMouseMove);
    window.addEventListener(
      READING_PANEL_TOGGLE_EVENT,
      this.handleReadingPanelToggle
    );
    window.addEventListener(
      READER_CENTER_OPEN_AI_EVENT,
      this.handleReaderAiRequest
    );

    window.addEventListener("keydown", this.handleReaderKeyDown);
    window.addEventListener("resize", this.handleViewportResize);
    window.addEventListener(
      READER_CENTER_PREPARE_SUSPEND_EVENT,
      this.handlePrepareSuspend
    );
    this.readerCenterPlaybackUnsubscribe = readerCenterPlaybackBridge.subscribe(
      (readerCenterPlaybackState) => {
        this.setState({ readerCenterPlaybackState });
      }
    );
    this.bindReaderProgressSync();
  }
  async UNSAFE_componentWillMount() {
    let url = document.location.href;
    let firstIndexOfQuestion = url.indexOf("?");
    let lastIndexOfSlash = url.lastIndexOf("/", firstIndexOfQuestion);
    let key = url.substring(lastIndexOfSlash + 1, firstIndexOfQuestion);
    if (ConfigService.getAllListConfig("seperateStyleBooks").includes(key)) {
      window.currentBookKey = key;
      this.props.handleBackgroundColor(
        ConfigService.getReaderConfig("backgroundColor") || ""
      );
    } else {
      window.currentBookKey = "";
    }
    this.props.handleFetchBooks();
    DatabaseService.getRecord(key, "books").then((book: Book | null) => {
      book = book || JSON.parse(ConfigService.getItem("tempBook") || "{}");
      if (!book) return;

      this.props.handleFetchPercentage(book);
      let readerMode =
        (book.format === "PDF" &&
          !ConfigService.getAllListConfig("convertPDFBooks").includes(
            book.key
          )) ||
        book.format.startsWith("CB")
          ? ConfigService.getReaderConfig("pdfReaderMode") || "scroll"
          : book.format === "EPUB"
          ? ConfigService.getReaderConfig("readerDocumentMode") || "scroll"
          : ConfigService.getReaderConfig("readerMode") || "double";
      this.props.handleReaderMode(readerMode);
      this.props.handleReadingBook(book);
      void DatabaseService.getAllRecords("notes")
        .then((notes) => postExistingBookAnnotations(notes, book as Book))
        .catch((error) => {
          console.error("Reader Center could not migrate annotations", error);
        });
      // Start event-driven reading-time tracking
      this.readingTimeUtil.start(book.key);
      // Initialise UI duration from persisted total
      const savedTotal = this.readingTimeUtil.getTotalSeconds(book.key);
      this.setState({ totalDuration: savedTotal, currentDuration: 0 });
      if (isElectron) {
        updateDiscordPresence(book);
      }
    });
  }

  componentDidUpdate(prevProps: ReaderProps) {
    this.bindReaderProgressSync();
    if (!prevProps.isSettingOpen && this.props.isSettingOpen) {
      this.setState({
        ...CLOSED_READER_CHROME_STATE,
        isProgressExpanded: false,
      });
    }
    const wasBlocking = isBlockingReaderPopupOpen(
      prevProps.isOpenMenu,
      prevProps.menuMode
    );
    const isBlocking = isBlockingReaderPopupOpen(
      this.props.isOpenMenu,
      this.props.menuMode
    );
    if (!wasBlocking && isBlocking) {
      PANEL_POSITIONS.forEach((position) => {
        this.cancelEnterReader(position);
        this.cancelLeaveReader(position);
      });
      if (this.supportsDockedPanels() && ["contents", "notes", "ai"].includes(this.state.activeReadingMenuItem || "")) {
        this.setState({ isProgressExpanded: false });
      } else {
        this.setState({
          ...CLOSED_READER_CHROME_STATE,
          isProgressExpanded: false,
        });
      }
    }
  }

  componentWillUnmount() {
    window.removeEventListener('reader-center:annotations-updated',this.annotationSyncNotice);
    window.removeEventListener(NAV_TAB_SELECT_EVENT,this.handleNavigationRequest);
    window.removeEventListener(NAV_TAB_TOGGLE_EVENT,this.handleNavigationToggle);
    this.stopThemeObserver?.();
    window.removeEventListener(
      READING_PANEL_TOGGLE_EVENT,
      this.handleReadingPanelToggle
    );
    window.removeEventListener(
      READER_CENTER_OPEN_AI_EVENT,
      this.handleReaderAiRequest
    );
    window.removeEventListener("keydown", this.handleReaderKeyDown);
    window.removeEventListener("resize", this.handleViewportResize);
    window.removeEventListener(
      READER_CENTER_PREPARE_SUSPEND_EVENT,
      this.handlePrepareSuspend
    );
    this.unbindReaderProgressSync();
    this.readerCenterPlaybackUnsubscribe?.();
    this.readerCenterPlaybackUnsubscribe = null;
    if (isElectron) {
      clearDiscordPresence();
    }
    clearInterval(this.tickTimer);
    if (this.autoShowTimer) {
      clearTimeout(this.autoShowTimer);
      this.autoShowTimer = null;
    }
    PANEL_POSITIONS.forEach((position) => {
      this.cancelEnterReader(position);
      this.cancelLeaveReader(position);
    });
    // Flush any in-flight session time before the component tears down
    this.readingTimeUtil.stop();
  }

  unbindReaderProgressSync = () => {
    const rendition = this.readerCenterProgressRendition;
    const listener = this.readerCenterProgressListener;
    if (rendition && listener && typeof rendition.off === "function") {
      rendition.off("page-changed", listener);
    }
    this.readerCenterProgressRendition = null;
    this.readerCenterProgressListener = null;
  };

  bindReaderProgressSync = () => {
    const rendition = this.props.htmlBook?.rendition;
    if (rendition === this.readerCenterProgressRendition) return;
    this.unbindReaderProgressSync();
    if (!rendition || typeof rendition.on !== "function") return;
    const listener = () => {
      syncReaderCenterProgress({
        rendition,
        currentBook: this.props.currentBook,
        config: ConfigService,
        handleFetchPercentage: this.props.handleFetchPercentage,
      });
    };
    this.readerCenterProgressRendition = rendition;
    this.readerCenterProgressListener = listener;
    rendition.on("page-changed", listener);
  };

  handlePrepareSuspend = (event: Event) => {
    const requestId = (event as CustomEvent).detail?.requestId;
    const bookKey = this.props.currentBook.key;
    const rendition = this.props.htmlBook?.rendition;
    if (
      typeof requestId !== "string" ||
      requestId.length === 0 ||
      !bookKey ||
      !rendition
    ) {
      return;
    }
    try {
      const state = createReaderCenterSuspendState({
        requestId,
        bookKey,
        route: window.location.hash,
        rendition,
        config: ConfigService,
      });
      window.parent.postMessage(state, "*");
    } catch (error) {
      console.error("Reader Center could not save the suspend position", error);
    }
  };

  cancelEnterReader = (position: string) => {
    isEdgeHovering[position] = false;
    if (enterTimers[position]) {
      clearTimeout(enterTimers[position]!);
      enterTimers[position] = null;
    }
  };

  scheduleEnterReader = (position: string) => {
    this.cancelEnterReader(position);
    isEdgeHovering[position] = true;
    const delay = this.state.isPreventTrigger ? 0 : PANEL_ENTER_DELAY;
    enterTimers[position] = setTimeout(() => {
      enterTimers[position] = null;
      if (!isEdgeHovering[position] || isMouseMoving) return;
      this.handleEnterReader(position);
    }, delay);
  };

  cancelLeaveReader = (position: string) => {
    if (leaveTimers[position]) {
      clearTimeout(leaveTimers[position]!);
      leaveTimers[position] = null;
    }
  };

  scheduleLeaveReader = (position: string) => {
    this.cancelLeaveReader(position);
    leaveTimers[position] = setTimeout(() => {
      leaveTimers[position] = null;
      this.handleLeaveReader(position);
    }, PANEL_LEAVE_DELAY);
  };

  handleEdgeMouseEnter = (position: PanelPosition) => {
    this.cancelLeaveReader(position);
    this.setState({ hoverPanel: position });
  };

  handleEdgeMouseLeave = (position: PanelPosition) => {
    this.cancelEnterReader(position);
    this.setState({ hoverPanel: "" });
  };

  handleEnterReader = (position: string) => {
    if (!PANEL_POSITIONS.includes(position as PanelPosition)) return;
    const panelPosition = position as PanelPosition;
    const item = getReaderMenuItemForPanelPosition(panelPosition);
    if (!item) {
      this.setState({
        ...CLOSED_READER_CHROME_STATE,
        isProgressExpanded: true,
      });
      return;
    }
    this.handleReadingMenuItem(item);
  };
  handleLeaveReader = (position: string) => {
    if (!PANEL_POSITIONS.includes(position as PanelPosition)) return;
    const panelPosition = position as PanelPosition;
    if (panelPosition === "bottom") {
      this.setState({ isProgressExpanded: false });
      return;
    }
    const item = getReaderMenuItemForPanelPosition(panelPosition);
    if (!item || !doesReaderMenuItemUsePanelPosition(this.state.activeReadingMenuItem, panelPosition)) return;
    this.setState({ ...CLOSED_READER_CHROME_STATE });
  };
  toggleReaderPanel = (position: PanelPosition) => {
    if (position === "bottom") {
      this.handleProgressToggle();
      return;
    }
    const item = getReaderMenuItemForPanelPosition(position);
    if (!item) return;
    if (
      doesReaderMenuItemUsePanelPosition(
        this.state.activeReadingMenuItem,
        position
      )
    ) {
      this.closeReaderContextPanel();
      return;
    }
    this.handleReadingMenuItem(item);
  };
  private supportsDockedPanels() {
    const minWidth = this.props.readerMode === 'double' ? 1440 : 1240;
    return this.props.currentBook.format === 'EPUB' && (window.innerWidth || document.body.clientWidth) >= minWidth;
  }
  handleNavigationRequest = (event: Event) => this.openNavigationRequest(event,false);
  handleNavigationToggle = (event: Event) => this.openNavigationRequest(event,true);
  private openNavigationRequest(event:Event,toggle:boolean) {
    const detail=(event as CustomEvent<{tab:string;keyword?:string;run?:boolean}>).detail,tab=detail?.tab;
    if(!['contents','bookmarks','notes','highlights','search'].includes(tab) || isBlockingReaderPopupOpen(this.props.isOpenMenu,this.props.menuMode) || this.props.isSettingOpen)return;
    const item=tab==='notes'||tab==='highlights'?'notes':'contents';
    if (item === 'contents' && this.supportsDockedPanels()) {
      const shouldOpen = !toggle || !this.state.contentsDocked || this.state.contentsDockTab !== tab;
      this.props.handleOpenMenu(false);
      this.setState({
        contentsDocked: shouldOpen,
        contentsDockTab: tab,
        readerSearchRequest: tab === 'search'
          ? {keyword: detail.keyword || '', run: !!detail.run, id: (this.state.readerSearchRequest?.id || 0) + 1}
          : this.state.readerSearchRequest,
      });
      return;
    }
    if(toggle&&this.state.activeReadingMenuItem===item&&this.state.readerNavigationTab===tab){this.closeReaderContextPanel();return;}
    this.props.handleOpenMenu(false);
    this.setState({...getReaderChromeStateForMenuItem(item),readerNavigationTab:tab,readerSearchRequest:tab==='search'?{keyword:detail.keyword || "",run:!!detail.run,id:(this.state.readerSearchRequest?.id||0)+1}:this.state.readerSearchRequest,isProgressExpanded:false});
  }
  handleReadingPanelToggle = (event: Event) => {
    const position = (event as CustomEvent<{ position: string }>).detail
      ?.position;
    if (!PANEL_POSITIONS.includes(position as PanelPosition)) return;
    this.toggleReaderPanel(position as PanelPosition);
  };
  closeReaderContextPanel = () => {
    const trigger = this.readerContextTrigger;
    this.readerContextTrigger = null;
    this.setState(
      { ...CLOSED_READER_CHROME_STATE, isProgressExpanded: false },
      () => trigger?.focus?.({ preventScroll: true })
    );
  };
  handleReadingSurfaceClick = () => {
    if (
      isBlockingReaderPopupOpen(this.props.isOpenMenu, this.props.menuMode)
    ) {
      return;
    }
    if (this.supportsDockedPanels() && ['contents', 'notes', 'ai'].includes(this.state.activeReadingMenuItem || '')) return;
    this.setState({
      ...(getReaderChromeStateAfterSurfaceClick(this.state) as Pick<
        ReaderState,
        | "isReadingMenuOpen"
        | "activeReadingMenuItem"
        | "isOpenLeftPanel"
        | "isOpenRightPanel"
        | "isOpenTopPanel"
        | "isOpenBottomPanel"
      >),
      isProgressExpanded: false,
    });
  };
  handleReadingSurfacePointerDown = () => {
    if (!this.props.isOpenMenu || this.props.menuMode !== "menu") return;
    this.props.handleOpenMenu(false);
    this.props.handleMenuMode("");
  };
  handleReaderKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    // The floating reader panel handles dismissal before the window-level shortcut.
    if (event.target instanceof Element && event.target.closest('[data-reader-panel]')) return;
    if (this.props.isOpenMenu && this.props.menuMode === "menu") {
      this.props.handleOpenMenu(false);
      this.props.handleMenuMode("");
    }
    if (this.state.activeReadingMenuItem) {
      this.closeReaderContextPanel();
      return;
    }
    if (this.supportsDockedPanels() && this.state.contentsDocked) {
      this.setState({ contentsDocked: false }, () =>
        document.querySelector<HTMLButtonElement>('[data-reader-document-toolbar] [data-reader-command="contents"]')?.focus({ preventScroll: true })
      );
      return;
    }
    this.setState({
      ...CLOSED_READER_CHROME_STATE,
      isProgressExpanded: false,
    });
  };
  openReaderAiPanel = async () => {
    let chapterText = "";
    try {
      chapterText = (await this.props.htmlBook?.rendition?.chapterText?.()) || "";
    } catch (error) {
      console.warn("Reader Center could not prepare AI chapter context", error);
    }
    if (chapterText) this.props.handleOriginalText(chapterText);
    this.setState({
      ...(getReaderChromeStateForMenuItem("ai") as Pick<
        ReaderState,
        | "isReadingMenuOpen"
        | "activeReadingMenuItem"
        | "isOpenLeftPanel"
        | "isOpenRightPanel"
        | "isOpenTopPanel"
        | "isOpenBottomPanel"
      >),
      isProgressExpanded: false,
    });
  };
  handleReaderAiRequest = () => {
    void this.openReaderAiPanel();
  };
  handleSpeechToggle = (event?: React.MouseEvent<HTMLButtonElement>) => {
    this.handleReadingMenuItem("speech", event?.currentTarget ?? null);
  };
  handlePageStep = async (direction: "next" | "previous") => {
    const book = this.props.currentBook;
    const rendition = this.props.htmlBook?.key === book.key ? this.props.htmlBook.rendition : null;
    const engine = createReaderEngine({rendition, nativePages: book.format === "PDF", chapterCount: this.props.htmlBook?.flattenChapters?.length || 0,
      save: position => ConfigService.setObjectConfig(book.key, position, "recordLocation")});
    await engine[direction]();
  };
  handleProgressToggle = (trigger?: HTMLButtonElement) => {
    if (trigger && !["contents","notes","appearance","ai"].includes(this.state.activeReadingMenuItem || "")) this.readerContextTrigger = trigger;
    if (
      isBlockingReaderPopupOpen(this.props.isOpenMenu, this.props.menuMode)
    ) {
      return;
    }
    const willOpen = !this.state.isProgressExpanded;
    this.setState({
      ...CLOSED_READER_CHROME_STATE,
      isProgressExpanded: willOpen,
    });
  };
  handleReadingMenuItem = (
    item: "contents" | "ai" | "notes" | "speech" | "appearance" | "more",
    trigger: HTMLButtonElement | null = null
  ) => {
    if (
      isBlockingReaderPopupOpen(this.props.isOpenMenu, this.props.menuMode)
    ) {
      return;
    }
    if (item === 'contents' && this.supportsDockedPanels()) {
      const closingDock = this.state.contentsDocked || this.state.activeReadingMenuItem === 'contents';
      this.props.handleOpenMenu(false);
      if (this.state.activeReadingMenuItem === 'contents') {
        this.setState({ ...CLOSED_READER_CHROME_STATE, contentsDocked: false });
      } else {
        this.setState({ contentsDocked: !closingDock, contentsDockTab: 'contents', isProgressExpanded: false });
      }
      return;
    }
    if (trigger) this.readerContextTrigger = document.querySelector<HTMLButtonElement>(`[data-reader-toolbar-primary] [data-reader-command="${item}"]`) || trigger;
    const isSameItemOpen =
      this.state.activeReadingMenuItem === item &&
      (item !== "speech" || this.props.isSpeechOpen);
    if (isSameItemOpen) {
      this.closeReaderContextPanel();
      return;
    }
    if (item === "ai") {
      void this.openReaderAiPanel();
      return;
    }
    if (item === "speech") {
      if (this.props.isSettingOpen) this.props.handleSetting(false);
      this.props.handleSpeechDialog(true);
    }
    this.props.handleOpenMenu(false);
    this.setState(
      {
        ...(getReaderChromeStateForMenuItem(item) as Pick<
          ReaderState,
          | "isReadingMenuOpen"
          | "activeReadingMenuItem"
          | "isOpenLeftPanel"
          | "isOpenRightPanel"
          | "isOpenTopPanel"
          | "isOpenBottomPanel"
        >),
        isProgressExpanded: false,
        readerNavigationTab: item === "notes" ? "notes" : item === "contents" ? "contents" : this.state.readerNavigationTab,
      }
    );
  };
  handleLocation = () => {
    let position = this.props.htmlBook.rendition.getPosition();

    ConfigService.setObjectConfig(
      this.props.currentBook.key,
      position,
      "recordLocation"
    );
  };
  handleReturnToLibrary = () => {
    if (this.props.htmlBook?.key === this.props.currentBook.key && this.props.htmlBook?.rendition) {
      this.handleLocation();
    }
    this.readingTimeUtil.stop();
    window.speechSynthesis?.cancel();
    transitionBook(this.props.currentBook.key, "close", () => {
      window.parent.postMessage({ type: "reader-center:navigate-library" }, "*");
      // Standalone previews have no Obsidian host to handle navigation.
      if (window.parent === window) window.location.hash = "/manager/home";
    });
  };
  private renderAdvancedTools() {
    if (!this.props.htmlBook) return null;
    return <div className="reader-center-more-actions">
      <button
        type="button"
        className="reader-center-more-action"
        onClick={this.handleReturnToLibrary}
      >
        <span className="icon-exit" aria-hidden="true"></span>
        <span>返回书架</span>
      </button>
      {(this.props.readerMode === "scroll" ||
        this.props.readerMode === "single") && (
        <div className="reader-center-more-scale">
          <div className="reader-center-more-scale-label">
            <span className="icon-zoom-in"></span>
            <span>缩放</span>
            <span>
              {this.state.scale === " "
                ? ""
                : `${Math.round(parseFloat(this.state.scale) * 100)}%`}
            </span>
          </div>
          <input
            aria-label="阅读缩放"
            className="input-progress"
            value={this.state.scale}
            type="range"
            max={4}
            min={0.5}
            step={0.01}
            onInput={(event: any) => {
              ConfigService.setReaderConfig(
                "scale",
                event.target.value
              );
            }}
            onChange={(event) => {
              this.setState({ scale: event.target.value });
            }}
            onMouseUp={() => {
              this.props.handleScale(this.state.scale);
              this.props.renderBookFunc();
            }}
            onTouchEnd={() => {
              this.props.handleScale(this.state.scale);
              this.props.renderBookFunc();
            }}
          />
        </div>
      )}

      {this.props.currentBook.format === "PDF" &&
        this.props.readerMode === "scroll" && (
          <button
            type="button"
            className="reader-center-more-action"
            onClick={() => {
              this.setState({ ...CLOSED_READER_CHROME_STATE });
              this.props.handlePdfCropDialog(
                !this.props.isPdfCropOpen
              );
            }}
          >
            <span className="icon-crop"></span>
            <span>裁剪</span>
          </button>
        )}

      {this.props.currentBook.format === "PDF" && (
        <button
          type="button"
          className="reader-center-more-action"
          onClick={() => {
            this.setState({ ...CLOSED_READER_CHROME_STATE });
            this.props.handleConvertDialog(
              !this.props.isConvertOpen
            );
          }}
        >
          <span className="icon-convert-text"></span>
          <span>转文字</span>
        </button>
      )}

      {this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        ) &&
        this.props.currentBook.description.indexOf("scanned") > -1 && (
          <button
            type="button"
            className="reader-center-more-action"
            onClick={() => {
              this.props.htmlBook.rendition.applyAnnotationConfig({
                isDrawing: this.props.isAnnotationOpen ? "no" : "yes",
              });
              this.setState({ ...CLOSED_READER_CHROME_STATE });
              this.props.handleAnnotationDialog(
                !this.props.isAnnotationOpen
              );
            }}
          >
            <span className="icon-edit"></span>
            <span>PDF 标注</span>
          </button>
        )}

    </div>;
  }
  private getContextPanelTitle() {
    switch (this.state.activeReadingMenuItem) {
      case "contents":
        return "目录";
      case "ai":
        return "AI 问书";
      case "notes":
        return "笔记";
      case "speech":
        return "朗读";
      case "appearance":
        return "字体与排版";
      case "more":
        return "更多阅读操作";
      default:
        return "";
    }
  }
  private renderContextPanelContent() {
    switch (this.state.activeReadingMenuItem) {
      case "contents":
      case "notes":
        return (
          <>
            <NavigationPanel
              embedded
              requestedTab={this.state.readerNavigationTab === "info" ? "notes" : this.state.readerNavigationTab}
              searchRequest={this.state.readerSearchRequest}
              onTabChange={(tab:string)=>this.setState({readerNavigationTab:tab})}
              {...({
                totalDuration: this.state.totalDuration,
              } as any)}
            />
          </>
        );
      case "ai":
        return <PopupAssist embedded chapter={this.props.currentChapter?.trim() || ""} />;
      case "speech":
        return null;
      case "appearance":
        return <SettingPanel advancedControls={null} />;
      case "more":
        return (
          <div className="reader-center-more-panel">
            {this.props.htmlBook && (
              <OperationPanel
                variant="stats"
                currentDuration={this.state.currentDuration}
              />
            )}
            {this.renderAdvancedTools()}
          </div>
        );
      default:
        return null;
    }
  }
  render() {
    const currentChapter = this.props.htmlBook?.key === this.props.currentBook.key
      ? this.props.currentChapter?.trim()
      : "";
    const chapterTitle = currentChapter && currentChapter !== "Unknown chapter"
      ? currentChapter
      : "";
    const isReaderChromeBlocked =
      isBlockingReaderPopupOpen(this.props.isOpenMenu, this.props.menuMode) ||
      this.props.isSettingOpen;

    const canDock = this.supportsDockedPanels();
    const leftPane = canDock && (this.state.contentsDocked || this.state.activeReadingMenuItem === 'contents');
    const rightPane = canDock && (this.state.activeReadingMenuItem === 'notes' || this.state.activeReadingMenuItem === 'ai');
    const paneLayout = leftPane ? (rightPane ? 'both' : 'left') : rightPane ? 'right' : '';
    const readerChromeTheme = getReaderAppearance();
    const pageBackground =
      this.props.backgroundColor ||
      ConfigService.getReaderConfig("backgroundColor") ||
      "";
    const readerShellStyle = {
      "--reader-center-shell-margin": `${this.state.readerShellMetrics.inlineMargin}px`,
      "--reader-center-shell-top": `${this.state.readerShellMetrics.topMargin}px`,
      "--reader-center-shell-bottom": `${this.state.readerShellMetrics.bottomMargin}px`,
      "--reader-center-toolbar-right": `${this.state.readerShellMetrics.toolbarRight}px`,
      "--reader-center-page-inline-inset": `${this.state.readerShellMetrics.pageInlineInset}px`,
      "--reader-center-page-top-inset": `${this.state.readerShellMetrics.pageTopInset}px`,
      "--reader-center-page-bottom-inset": `${this.state.readerShellMetrics.pageBottomInset}px`,
      "--reader-center-page-background": pageBackground || (readerChromeTheme === "dark" ? "#1e1e20" : "#ffffff"),
      "--reader-center-stage-background": "var(--ui-canvas)",
      "--reader-center-stage-foreground": "var(--ui-secondary)",
      "--reader-center-control-background": "var(--ui-overlay)",
    } as React.CSSProperties;
    const renditionProps = {
      handleLeaveReader: this.handleLeaveReader,
      handleEnterReader: this.handleEnterReader,
      handleReadingSurfaceClick: this.handleReadingSurfaceClick,
      handleReadingSurfacePointerDown: this.handleReadingSurfacePointerDown,
      handleReaderKeyDown: this.handleReaderKeyDown,
      isShow: Boolean(
        this.state.activeReadingMenuItem || this.state.isProgressExpanded
      ),
    };
    return (
      <div className={`viewer ${readerSurface.surface}`} data-reader-ui-theme={readerChromeTheme} data-reader-split={canDock ? paneLayout || "ready" : undefined} data-reader-document-flow={this.props.currentBook.format === "EPUB" && this.props.readerMode === "scroll" ? "" : undefined} data-reader-document-paged={this.props.currentBook.format === "EPUB" && this.props.readerMode !== "scroll" ? "" : undefined} data-reader-document-spread={this.props.currentBook.format === "EPUB" && this.props.readerMode === "double" ? "" : undefined} data-reader-book-page={this.props.currentBook.key} data-reader-book-ready={this.props.htmlBook?.key === this.props.currentBook.key} style={readerShellStyle}>
        <Tooltip id="my-tooltip" style={{ zIndex: 25 }} />

        <ReaderPaperThemeSync bookKey={this.props.currentBook.key} onBackground={this.props.handleBackgroundColor} onRender={this.props.renderBookFunc}/>
        <ReaderChrome title={this.props.currentBook.name} chapter={chapterTitle}
          percentage={this.props.percentage || 0} active={this.state.activeReadingMenuItem}
          docked={canDock} contentsOpen={leftPane} inspectorOpen={rightPane}
          railHidden={!canDock && !!this.state.activeReadingMenuItem && !(leftPane && this.state.activeReadingMenuItem === "contents") && !rightPane && ["contents","notes","appearance","ai","speech","more"].includes(this.state.activeReadingMenuItem)} blocked={isReaderChromeBlocked} progressOpen={this.state.isProgressExpanded}
          speechStatus={PLAYBACK_STATE_LABEL[this.state.readerCenterPlaybackState]}
          onBack={this.handleReturnToLibrary} onSelect={this.handleReadingMenuItem}
          onPrevious={() => this.handlePageStep("previous")} onNext={() => this.handlePageStep("next")}
          onProgress={this.handleProgressToggle}
          footer={this.props.currentBook.key?<ReadingFooter key={this.props.currentBook.key} {...this.props} blocked={isReaderChromeBlocked} onProgress={this.handleProgressToggle}/>:undefined}
          fullscreen={<OperationPanel variant="fullscreen" compact />}
          bookmark={this.props.htmlBook?.key === this.props.currentBook.key ? <OperationPanel variant="bookmark" disabled={isReaderChromeBlocked} /> : undefined}
        />

        {this.props.isSettingOpen && (
          <SettingDialog />
        )}
        <Toaster
          toastOptions={{
            style: {
              wordWrap: "break-word",
              wordBreak: "break-word",
              whiteSpace: "normal",
              overflowWrap: "break-word",
            },
          }}
        />

        <div
          className="left-panel"
          onMouseEnter={() => this.handleEdgeMouseEnter("left")}
          onMouseLeave={() => this.handleEdgeMouseLeave("left")}
          style={this.state.hoverPanel === "left" ? { opacity: 0.5 } : {}}
          onClick={() => {
            this.handleEnterReader("left");
          }}
        >
          <span className="icon-grid panel-icon"></span>
        </div>
        <div
          className="right-panel"
          onMouseEnter={() => this.handleEdgeMouseEnter("right")}
          onMouseLeave={() => this.handleEdgeMouseLeave("right")}
          style={this.state.hoverPanel === "right" ? { opacity: 0.5 } : {}}
          onClick={() => {
            this.handleEnterReader("right");
          }}
        >
          <span className="icon-grid panel-icon"></span>
        </div>
        <div
          className="top-panel"
          onMouseEnter={() => this.handleEdgeMouseEnter("top")}
          style={
            this.state.hoverPanel === "top"
              ? {
                  opacity: 0.5,
                  marginLeft:
                    this.props.isNavLocked && !this.props.isSettingLocked
                      ? 150
                      : 0,
                }
              : {
                  marginLeft:
                    this.props.isNavLocked && !this.props.isSettingLocked
                      ? 150
                      : 0,
                }
          }
          onMouseLeave={() => this.handleEdgeMouseLeave("top")}
          onClick={() => {
            this.handleEnterReader("top");
          }}
        >
          <span className="icon-grid panel-icon"></span>
        </div>
        <div
          className="bottom-panel"
          onMouseEnter={() => this.handleEdgeMouseEnter("bottom")}
          onMouseLeave={() => this.handleEdgeMouseLeave("bottom")}
          onClick={() => {
            this.handleEnterReader("bottom");
          }}
          style={
            this.state.hoverPanel === "bottom"
              ? {
                  opacity: 0.5,
                  marginLeft:
                    this.props.isNavLocked && !this.props.isSettingLocked
                      ? 150
                      : 0,
                }
              : {
                  marginLeft:
                    this.props.isNavLocked && !this.props.isSettingLocked
                      ? 150
                      : 0,
                }
          }
        >
          <span className="icon-grid panel-icon"></span>
        </div>

        {canDock && <ReaderDock open={leftPane} blocked={isReaderChromeBlocked}
          className={readerSurface.leftDock} aria-label="章节目录面板" id="reader-contents-dock">
          <NavigationPanel embedded pane="contents" totalDuration={this.state.totalDuration}
            requestedTab={this.state.contentsDocked ? this.state.contentsDockTab : this.state.readerNavigationTab}
            searchRequest={this.state.readerSearchRequest}
            onTabChange={(tab: string) => this.setState({contentsDocked: true, contentsDockTab: tab})}/>
        </ReaderDock>}
        {canDock && <ReaderDock open={rightPane} blocked={isReaderChromeBlocked}
          className={readerSurface.rightDock} data-reader-inspector="" aria-label={this.state.activeReadingMenuItem === 'ai' ? 'AI 问书面板' : '读书笔记面板'} id="reader-context-dock">
          <NavigationPanel embedded pane="notes" totalDuration={this.state.totalDuration}
            requestedTab={this.state.activeReadingMenuItem === 'ai' ? 'ask' : ['notes', 'highlights', 'info'].includes(this.state.readerNavigationTab) ? this.state.readerNavigationTab : 'notes'}
            ask={this.state.activeReadingMenuItem === 'ai' ? this.renderContextPanelContent() : null}
            onTabChange={(tab: string) => {
              if (tab === 'ask') void this.openReaderAiPanel();
              else this.setState({...getReaderChromeStateForMenuItem('notes'), readerNavigationTab: tab});
            }}/>
        </ReaderDock>}
        <ReaderPanel open={!isReaderChromeBlocked && !rightPane && !(leftPane && this.state.activeReadingMenuItem === 'contents') && !!this.state.activeReadingMenuItem && ["contents","notes","appearance","ai","more"].includes(this.state.activeReadingMenuItem)}
          label={this.getContextPanelTitle()}
          wide={this.state.activeReadingMenuItem === "ai"} style={readerShellStyle}
          triggerRef={{current:this.readerContextTrigger}} onClose={this.closeReaderContextPanel}
        >{this.state.activeReadingMenuItem === "appearance" ? <SettingPanel advancedControls={null} /> : this.renderContextPanelContent()}</ReaderPanel>

        <SpeechWorkspace open={!isReaderChromeBlocked && this.state.activeReadingMenuItem === "speech"}
          label="朗读" style={readerShellStyle} triggerRef={{current:this.readerContextTrigger}} onClose={this.closeReaderContextPanel}
        ><SpeechDialog embedded onRequestClose={this.closeReaderContextPanel}/></SpeechWorkspace>

        <ReaderPanel open={!isReaderChromeBlocked && this.state.isProgressExpanded} label="阅读进度"
          style={readerShellStyle} triggerRef={{current:this.readerContextTrigger}}
          onClose={this.closeReaderContextPanel}><ProgressPanel /></ReaderPanel>

        {this.props.currentBook.key && <Viewer {...(renditionProps as any)} />}
        {this.props.isConvertOpen && <ConvertDialog />}
        {this.props.isPdfCropOpen && <PdfCropDialog />}
        {this.props.isOpenPopupOptionDialog && (
          <>
            <PopupOptionDialog />
            <div className="drag-background"></div>
          </>
        )}
        {this.props.isAnnotationOpen && <AnnotationDialog />}
      </div>
    );
  }
}

export default Reader;
