import ReaderOverlayPortal from "../../../pages/reader/ReaderOverlayPortal";
import { clampOverlayRect } from "../../../pages/reader/readerOverlayGeometry";
import React from "react";
import "./popupMenu.css";
import PopupOption from "../popupOption";
import ColorOption from "../../colorOption";
import { PopupMenuProps, PopupMenuStates } from "./interface";
import { getIframeDoc } from "../../../utils/reader/docUtil";
import {
  ConfigService,
  HighlightUtil,
} from "../../../assets/lib/kookit-extra-browser.min";
import {
  getSelection,
  getSelectionSentence,
} from "../../../utils/reader/mouseEvent";
import { createHighlight } from "../../../utils/reader/noteUtil";
import DatabaseService from "../../../utils/storage/databaseService";
import Note from "../../../models/Note";
import { postAnnotationUpsert } from "../../../utils/reader/readerCenterAnnotationBridge";

declare var window: any;

const MENU_WIDTH = 456;
const MENU_HEIGHT_SELECTION = 82;
const MENU_HEIGHT_HIGHLIGHT = 154;

class PopupMenu extends React.Component<PopupMenuProps, PopupMenuStates> {
  private menuElement = React.createRef<HTMLDivElement>();
  highlighter: any;
  highlightUtil: any;
  timer!: NodeJS.Timeout;
  key: any;
  mode: string;
  showNote: boolean;
  isFirstShow: boolean;
  rect: any;
  private isCreatingHighlight = false;
  private selectionDocs: Document[] = [];
  constructor(props: PopupMenuProps) {
    super(props);
    this.highlightUtil = new HighlightUtil(ConfigService);
    this.showNote = false;
    this.isFirstShow = false;
    this.highlighter = null;
    this.mode = "";
    this.state = {
      deleteKey: "",
      rect: this.props.rect,
      isRightEdge: false,
      activeNote: null,
      isHighlightPickerOpen: false,
    };
  }
  UNSAFE_componentWillReceiveProps(nextProps: PopupMenuProps) {
    if (nextProps.readerMode !== this.props.readerMode || (nextProps.chapterDocIndex !== this.props.chapterDocIndex && (!nextProps.rect || nextProps.rect === this.props.rect))) {
      this.props.handleOpenMenu(false);
      return;
    }
    if (nextProps.noteKey !== this.props.noteKey) {
      void this.loadActiveNote(nextProps.noteKey);
    }
    if (nextProps.rect !== this.props.rect) {
      this.setState(
        {
          rect: nextProps.rect,
        },
        () => {
          this.openMenu(nextProps.noteKey);
        }
      );
    }
  }

  componentDidMount() {
    window.addEventListener("resize", this.hideStaleMenu);
    document.addEventListener("scroll", this.hideStaleMenu, true);
    this.bindSelectionScroll();
  }
  componentWillUnmount() {
    window.removeEventListener("resize", this.hideStaleMenu);
    document.removeEventListener("scroll", this.hideStaleMenu, true);
    for (const doc of this.selectionDocs) doc.removeEventListener("scroll", this.hideStaleMenu, true);
  }
  bindSelectionScroll = () => {
    for (const doc of this.selectionDocs) doc.removeEventListener("scroll", this.hideStaleMenu, true);
    this.selectionDocs = getIframeDoc(this.props.currentBook.format).filter((doc): doc is Document => Boolean(doc));
    for (const doc of this.selectionDocs) doc.addEventListener("scroll", this.hideStaleMenu, true);
  };
  hideStaleMenu = () => { if (this.props.menuMode === "menu") this.props.handleOpenMenu(false); };
  loadActiveNote = async (noteKey: string) => {
    if (!noteKey) {
      this.setState({ activeNote: null });
      return;
    }
    const note = await DatabaseService.getRecord(noteKey, "notes");
    this.setState({ activeNote: note || null });
  };

  handleExistingHighlightClick = (event: Event) => {
    const target = event.target as HTMLElement;
    const noteKey = target?.dataset?.key || "";
    if (!noteKey) return;
    const rect = target.getBoundingClientRect();
    this.props.handleNoteKey(noteKey);
    this.props.handleMenuMode("menu");
    this.props.handleOpenMenu(true);
    this.setState({ rect }, () => this.showMenu());
    void this.loadActiveNote(noteKey);
  };

  handleExistingHighlightStyleChange = async (value: { styleType: string; color: string }) => {
    const note = this.state.activeNote;
    if (!note || !this.props.noteKey) return;
    const updated: Note = Object.assign(note, {
      color: this.highlightUtil.formatHighlightValue(value),
    });
    await DatabaseService.updateRecord(updated, "notes");
    this.props.htmlBook?.rendition?.removeOneNote?.(
      this.props.noteKey,
      updated.chapterIndex
    );
    await this.props.htmlBook?.rendition?.createOneNote?.(
      updated,
      this.handleExistingHighlightClick
    );
    postAnnotationUpsert(updated, this.props.currentBook);
    this.setState({ activeNote: updated });
    this.props.handleFetchNotes();
  };

  handleShowDelete = (deleteKey: string) => {
    this.setState({ deleteKey });
  };
  handleHighlightPickerToggle = () => {
    this.setState(
      { isHighlightPickerOpen: !this.state.isHighlightPickerOpen },
      this.showMenu
    );
  };
  showMenu = () => {
    let rect = this.state.rect;
    if (!rect) return;
    this.bindSelectionScroll();
    this.setState({ isRightEdge: false }, () => {
      let { posX, posY } = this.getHtmlPosition(rect);
      this.props.handleOpenMenu(true);
      const popupMenu = this.menuElement.current;
      popupMenu?.setAttribute("style", `position:fixed;left:${posX}px;top:${posY}px`);
    });
  };
  getHtmlPosition(rect: any) {
    let pageSize = this.props.rendition.getPageSize(this.props.chapterDocIndex);
    const menuHeight = this.props.noteKey || this.state.isHighlightPickerOpen
      ? MENU_HEIGHT_HIGHLIGHT
      : MENU_HEIGHT_SELECTION;
    let posY = rect.bottom - pageSize.scrollTop;
    let posX = rect.left + rect.width / 2;
    // fix popup position when crossing pages
    if (rect.width > pageSize.sectionWidth && rect.left < 0) {
      posX = rect.left + rect.width;
    }
    if (
      rect.top < menuHeight &&
      pageSize.height - rect.top - rect.height < menuHeight &&
      this.props.readerMode !== "scroll"
    ) {
      this.props.handleChangeDirection(true);
      posY = rect.top + 16 + pageSize.top;
    } else if (
      pageSize.height - rect.height < menuHeight &&
      pageSize.height - rect.height > -10
    ) {
      this.props.handleChangeDirection(true);
      posY = rect.top - pageSize.scrollTop + 16;
    } else if (
      rect.height - pageSize.height > 0 &&
      this.props.readerMode === "scroll"
    ) {
      posY = 40;
    } else if (posY < pageSize.height - menuHeight + pageSize.top) {
      this.props.handleChangeDirection(true);
      posY = posY + 16 + pageSize.top;
    } else {
      posY = posY - rect.height - menuHeight + pageSize.top;
    }
    posX = posX - MENU_WIDTH / 2 + pageSize.left;
    if (
      this.props.currentBook.format === "PDF" &&
      this.props.readerMode === "double" &&
      this.props.chapterDocIndex % 2 === 1 &&
      !ConfigService.getAllListConfig("convertPDFBooks").includes(
        this.props.currentBook.key
      )
    ) {
      posX = posX + pageSize.sectionWidth + pageSize.gap;
    }
    if (
      this.props.currentBook.format === "PDF" &&
      this.props.readerMode === "scroll" &&
      !ConfigService.getAllListConfig("convertPDFBooks").includes(
        this.props.currentBook.key
      ) &&
      posY < 0
    ) {
      posY = posY + pageSize.offsetTop;
    }
    if (posY < 0) {
      posY = 16;
    }
    if (posY > pageSize.height - menuHeight) {
      posY = pageSize.height - menuHeight;
    }
    if (
      this.props.readerMode === "scroll" &&
      this.props.currentBook.format === "PDF"
    ) {
      posX = posX - pageSize.scrollLeft;
    }
    const point = clampOverlayRect({left: posX, top: posY, right: posX, bottom: posY}, {width: Math.min(MENU_WIDTH, window.innerWidth - 24), height: menuHeight}, {width: window.innerWidth, height: window.innerHeight}, 12);
    return {posX: point.left, posY: point.top};
  }

  openMenu = (noteKey: string = this.props.noteKey) => {
    this.setState({
      deleteKey: "",
      isHighlightPickerOpen: false,
    });
    if (noteKey) {
      void this.loadActiveNote(noteKey);
      this.showMenu();
      this.props.handleMenuMode("menu");
      this.props.handleOpenMenu(true);
      return;
    }
    let docs = getIframeDoc(this.props.currentBook.format);
    let sel: Selection | null = null;
    for (let i = 0; i < docs.length; i++) {
      let doc = docs[i];
      if (!doc) continue;
      if (
        this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        )
      ) {
        let targetIframe = doc?.defaultView?.frameElement;
        let id = targetIframe?.getAttribute("id") || "";
        let chapterDocIndex = id ? parseInt(id.split("-").reverse()[0]) : 0;
        if (chapterDocIndex !== this.props.chapterDocIndex) {
          continue;
        }
      }

      sel = doc.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        break;
      }
    }
    this.props.handleChangeDirection(false);
    if (this.props.isOpenMenu && !noteKey) {
      this.props.handleMenuMode("");
      this.props.handleOpenMenu(false);
      this.props.handleNoteKey("");
    }
    if (!sel) return;
    if (sel.isCollapsed) {
      this.props.isOpenMenu && this.props.handleOpenMenu(false);
      this.props.handleMenuMode("menu");
      this.props.handleNoteKey("");
      return;
    }

    this.showMenu();
    this.props.handleMenuMode("menu");
  };

  handleDigest = async (value = this.props.highlight) => {
    if (this.isCreatingHighlight) return;
    this.isCreatingHighlight = true;
    try {
      await createHighlight({
        currentBook: this.props.currentBook,
        htmlBook: this.props.htmlBook,
        chapterDocIndex: this.props.chapterDocIndex,
        chapter: this.props.chapter,
        color: this.highlightUtil.formatHighlightValue(value),
        t: this.props.t,
        onNoteClick: this.handleExistingHighlightClick,
        onSuccess: () => {
          this.props.handleOpenMenu(false);
          this.props.handleFetchNotes();
          this.props.handleMenuMode("");
        },
      });
    } finally {
      this.isCreatingHighlight = false;
    }
  };

  handleSelectAction = async (action: string, sel: Selection) => {
    const format = this.props.currentBook.format;
    const text = getSelection(format);
    if (!text) return;

    switch (action) {
      case "translation":
        this.props.handleOriginalText(text);
        this.props.handleMenuMode("trans");
        this.props.handleOpenMenu(true);
        break;
      case "dict":
        this.props.handleOriginalText(text);
        this.props.handleOriginalSentence(getSelectionSentence(format));
        this.props.handleMenuMode("dict");
        this.props.handleOpenMenu(true);
        break;
      case "highlight":
        await createHighlight({
          currentBook: this.props.currentBook,
          htmlBook: this.props.htmlBook,
          chapterDocIndex: this.props.chapterDocIndex,
          chapter: this.props.chapter,
          color: this.highlightUtil.formatHighlightValue(this.props.highlight),
          t: this.props.t,
          onSuccess: () => {
            this.props.handleOpenMenu(false);
          },
        });
        break;
      case "note":
        this.props.handleMenuMode("note");
        this.showMenu();
        this.props.handleOpenMenu(true);
        break;
      case "speaker":
        const msg = new SpeechSynthesisUtterance();
        msg.text = text;
        if (window.speechSynthesis && window.speechSynthesis.getVoices) {
          msg.voice = window.speechSynthesis.getVoices()[0];
          window.speechSynthesis.speak(msg);
        }
        break;
      default:
        this.showMenu();
        this.props.handleMenuMode("menu");
        break;
    }
  };

  render() {
    const PopupProps = {
      chapterDocIndex: this.props.chapterDocIndex,
      chapter: this.props.chapter,
      handleExistingHighlightClick: this.handleExistingHighlightClick,
      handleHighlightPickerToggle: this.handleHighlightPickerToggle,
    };
    const ColorProps = {
      handleDigest: this.handleDigest,
      isEdit: Boolean(this.props.noteKey),
      noteItem: this.state.activeNote,
      onCommit: this.handleExistingHighlightStyleChange,
    };
    return (
      <ReaderOverlayPortal>
        <div
          ref={this.menuElement}
          className={`popup-menu-container${
            this.props.noteKey || this.state.isHighlightPickerOpen
              ? " has-highlight-options"
              : ""
          }`}
          style={this.props.isOpenMenu ? {} : { display: "none" }}
        >
          <div
            className="popup-menu-box"
            style={this.props.menuMode === "menu" ? {} : { display: "none" }}
          >
            <PopupOption {...(PopupProps as any)} />
          </div>
          {(this.props.noteKey && this.state.activeNote) ||
          this.state.isHighlightPickerOpen ? (
            <div
              className="popup-color-box"
              style={this.props.menuMode === "menu" ? {} : { display: "none" }}
            >
              <ColorOption {...(ColorProps as any)} />
            </div>
          ) : null}
        </div>
      </ReaderOverlayPortal>
    );
  }
}

export default PopupMenu;
