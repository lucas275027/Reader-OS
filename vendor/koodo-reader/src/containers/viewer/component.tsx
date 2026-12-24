import {syncLocalWeRead} from '../../utils/reader/weReadLocalNotes';
import {prepareWeReadHighlights} from '../../utils/reader/weReadHighlightRanges';
import toast from 'react-hot-toast';
import {highlightChapterIndex} from '../../reader-ui/adapters/highlightChapter';
import {subscribeSelectionEvents} from "../../reader-ui/adapters/selectionEvents";
import React from "react";
import { READER_CENTER_PRODUCT } from "../../constants/readerCenterProduct";
import { ViewerProps, ViewerState } from "./interface";
import { withRouter } from "react-router-dom";
import BookUtil from "../../utils/file/bookUtil";
import PopupMenu from "../../components/popups/popupMenu";
import Background from "../../components/background";
import StyleUtil from "../../utils/reader/styleUtil";
import { getLogicalPaginationSpreadWidth } from "../../utils/reader/logicalPaginationWidth";
import "./index.css";
import { htmlMouseEvent } from "../../utils/reader/mouseEvent";
import ImageViewer from "../../components/imageViewer";
import { getIframeDoc } from "../../utils/reader/docUtil";
import PopupBox from "../../components/popups/popupBox";
import Note from "../../models/Note";
import PageWidget from "../pageWidget";
import {
  BRUSH_WIDTHS,
  getDefaultOcrEngine,
  getDefaultOcrLang,
  getPageWidth,
  getParserRegex,
  getPdfPassword,
  getServerRegion,
  getTextRules,
} from "../../utils/common";
import _ from "underscore";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import * as Kookit from "../../assets/lib/kookit.min";
import PopupRefer from "../../components/popups/popupRefer";
import DatabaseService from "../../utils/storage/databaseService";
import { getOcrResult, getOcrResultV2 } from "../../utils/request/reader";
import { BookHelper } from "../../assets/lib/kookit.min";
import { parseWithSystemOCR } from "../../utils/request/common";
import {
  bindReaderSurfaceClick,
  bindReaderSurfacePointerDown,
  createReaderRenderGate,
} from "../../pages/reader/readerChrome";
declare var window: any;

class Viewer extends React.Component<ViewerProps, ViewerState> {
  private resizeHandler: (() => void) | null = null;
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;
  private renderGate = createReaderRenderGate();
  private selectionEventCleanups: Array<() => void> = [];
  lock: boolean;
  constructor(props: ViewerProps) {
    super(props);
    this.state = {
      cfiRange: null,
      contents: null,
      rect: null,
      key: "",
      isFirst: true,
      chapterTitle:
        ConfigService.getObjectConfig(
          this.props.currentBook.key,
          "recordLocation",
          {}
        ).chapterTitle || "",
      isDisablePopup: ConfigService.getReaderConfig("isDisablePopup") === "yes",
      isTouch: ConfigService.getReaderConfig("isTouch") === "yes" || !!window.matchMedia?.("(any-pointer: coarse)").matches,
      chapterDocIndex: parseInt(
        ConfigService.getObjectConfig(
          this.props.currentBook.key,
          "recordLocation",
          {}
        ).chapterDocIndex || 0
      ),
      pageOffset: "",
      pageWidth: "",
      chapter: "",
      rendition: null,
    };
    this.lock = false;
  }
  UNSAFE_componentWillMount() {
    this.props.handleFetchBookmarks();
    this.props.handleFetchNotes();
    this.props.handleFetchBooks();
  }
  private weReadTimer: ReturnType<typeof setInterval>|null=null;
  private weReadMounted=false;
  private weReadChecked=0;
  refreshWeRead=async(force=false)=>{
    if(!this.weReadMounted||!this.state.rendition||(!force&&Date.now()-this.weReadChecked<60000))return;
    this.weReadChecked=Date.now();const book=this.props.currentBook,rendition=this.state.rendition;
    try{const result=await syncLocalWeRead(book,rendition,()=>this.weReadMounted&&this.props.currentBook.key===book.key&&this.state.rendition===rendition);if(!this.weReadMounted||this.props.currentBook.key!==book.key)return;if(result.updated){this.props.handleFetchNotes();await this.handleHighlight(rendition);}if(force)toast(`微信读书笔记已检查，更新 ${result.updated} 条${result.unlocated?`，${result.unlocated} 条待定位`:""}`);}
    catch(error){if(this.weReadMounted)toast.error(error instanceof Error?error.message:"微信读书笔记同步失败");}
  };
  private weReadFocus=()=>{void this.refreshWeRead();};
  private weReadManual=()=>{void this.refreshWeRead(true);};
  componentDidMount() {
    this.weReadMounted=true;this.weReadTimer=setInterval(this.weReadFocus,300000);window.addEventListener("focus",this.weReadFocus);window.addEventListener("reader-os:sync-weread",this.weReadManual);
    this.handleRenderBook();
    //make sure page width is always 12 times, section = Math.floor(element.clientWidth / 12), or text will be blocked
    this.setState(
      getPageWidth(
        this.props.readerMode,
        this.props.scale,
        parseInt(this.props.margin),
        this.props.isNavLocked,
        this.props.isSettingLocked
      )
    );
    this.props.handleRenderBookFunc(this.handleRenderBook);
    this.resizeHandler = () => {
      this.setState(
        getPageWidth(
          this.props.readerMode,
          this.props.scale,
          parseInt(this.props.margin),
          this.props.isNavLocked,
          this.props.isSettingLocked
        )
      );
      if (this.resizeTimer) {
        clearTimeout(this.resizeTimer);
      }
      this.resizeTimer = setTimeout(() => {
        this.resizeTimer = null;
        this.handleRenderBook();
      }, 500);
    };
    window.addEventListener("resize", this.resizeHandler);
  }
  componentWillUnmount() {
    this.weReadMounted=false;if(this.weReadTimer)clearInterval(this.weReadTimer);window.removeEventListener("focus",this.weReadFocus);window.removeEventListener("reader-os:sync-weread",this.weReadManual);
    this.selectionEventCleanups.forEach(cleanup => cleanup());
    this.selectionEventCleanups = [];
    if (this.resizeHandler) {
      window.removeEventListener("resize", this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.resizeTimer) {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = null;
    }
  }
  async UNSAFE_componentWillReceiveProps(nextProps: ViewerProps) {
    if (
      nextProps.margin !== this.props.margin ||
      nextProps.scale !== this.props.scale ||
      nextProps.readerMode !== this.props.readerMode ||
      nextProps.isNavLocked !== this.props.isNavLocked ||
      nextProps.isSettingLocked !== this.props.isSettingLocked
    ) {
      this.setState(
        getPageWidth(
          nextProps.readerMode,
          nextProps.scale,
          parseInt(nextProps.margin),
          nextProps.isNavLocked,
          nextProps.isSettingLocked
        )
      );
    }
  }
  handleHighlight = async (rendition: any) => {
    if (!rendition) return;
    let highlighters: any = await DatabaseService.getRecordsByBookKey(
      this.props.currentBook.key,
      "notes"
    );
    if (!highlighters) return;
    let highlightersByChapter = highlighters.filter((item: Note) => {
      let cfi = JSON.parse(item.cfi);
      if(cfi.readerOsWeReadPending)return false;
      if (cfi.cfi) {
        // epub from 1.5.2 or older
        return (
          item.chapter ===
          rendition.getChapterDoc()[this.state.chapterDocIndex].label
        );
      } else if (cfi.fingerprint) {
        // pdf from 1.7.4 or older
        return cfi.page - 1 === this.state.chapterDocIndex;
      } else {
        return item.chapterIndex === this.state.chapterDocIndex;
      }
    });
    if (this.props.currentBook.format === "PDF") {
      highlightersByChapter = highlightersByChapter.map((item: Note) => {
        let cfi = JSON.parse(item.cfi);
        if (cfi.fingerprint) {
          item.chapterIndex = cfi.page - 1;
          cfi.chapterDocIndex = cfi.page - 1 + "";
          cfi.chapterHref = "title" + (cfi.page - 1);
          item.cfi = JSON.stringify(cfi);
        }

        return item;
      });
    }
    if(this.props.currentBook.format==="EPUB"&&highlightersByChapter.some((n:any)=>n.key.startsWith("weread-local-"))){
      await rendition.renderHighlighters([],this.handleExistingHighlightClick);const doc=rendition.getDocument();if(doc)highlightersByChapter=prepareWeReadHighlights(highlightersByChapter,doc);
    }
    await rendition.renderHighlighters(
      highlightersByChapter,
      this.handleExistingHighlightClick
    );
    if (
      this.props.currentBook.format === "PDF" &&
      (this.props.readerMode === "double" ||
        this.props.readerMode === "scroll") &&
      !ConfigService.getAllListConfig("convertPDFBooks").includes(
        this.props.currentBook.key
      )
    ) {
      let highlightersByChapter = highlighters.filter((item: Note) => {
        let cfi = JSON.parse(item.cfi);
        if (cfi.fingerprint) {
          // pdf from 1.7.4 or older
          return cfi.page === this.state.chapterDocIndex;
        } else {
          return item.chapterIndex === this.state.chapterDocIndex + 1;
        }
      });
      if (this.props.currentBook.format === "PDF") {
        highlightersByChapter = highlightersByChapter.map((item: Note) => {
          let cfi = JSON.parse(item.cfi);
          if (cfi.fingerprint) {
            item.chapterIndex = cfi.page - 1;
            cfi.chapterDocIndex = cfi.page - 1 + "";
            cfi.chapterHref = "title" + (cfi.page - 1);
            item.cfi = JSON.stringify(cfi);
          }

          return item;
        });
      }
      await rendition.renderHighlighters(
        highlightersByChapter,
        this.handleExistingHighlightClick
      );
    }
  };
  handleExistingHighlightClick = (event: Event) => {
    const target = event.target as HTMLElement;
    const noteKey = target?.dataset?.key || "";
    if (!noteKey) return;
    const ownerDoc = target.ownerDocument;
    const targetIframe = ownerDoc?.defaultView?.frameElement;
    const id = targetIframe?.getAttribute("id") || "";
    const chapterDocIndex = highlightChapterIndex(this.props.currentBook.format, id, this.state.chapterDocIndex);
    this.props.handleNoteKey(noteKey);
    this.props.handleMenuMode("menu");
    this.props.handleOpenMenu(true);
    this.setState({
      rect: target.getBoundingClientRect(),
      chapterDocIndex,
    });
  };
  handleRenderBook = async () => {
    if (this.renderGate.deferIfLocked()) return;
    const pageArea = document.getElementById("page-area");
    if (!pageArea) return;
    let { key, path, format, name } = this.props.currentBook;
    if (ConfigService.getAllListConfig("seperateStyleBooks").includes(key)) {
      window.currentBookKey = key;
      this.props.handleBackgroundColor(
        ConfigService.getReaderConfig("backgroundColor") || ""
      );
    } else {
      window.currentBookKey = "";
    }
    if (format === "EPUB" && !pageArea.querySelector("iframe")) {
      pageArea.dataset.readerRestoring = "";
    }
    this.props.handleHtmlBook(null);
    if (this.state.rendition) {
      this.state.rendition.removeContent();
    }
    let isCacheExsit = await BookUtil.isBookExist("cache-" + key, "zip", path);
    BookUtil.fetchBook(
      isCacheExsit ? "cache-" + key : key,
      isCacheExsit ? "zip" : format.toLowerCase(),
      true,
      path
    ).then(async (result: any) => {
      const crop = ConfigService.getObjectConfig(
        this.props.currentBook.key,
        "pdfCrop",
        null
      );
      let pdfCrop;
      if (crop) {
        const top = Number(crop.top) || 0;
        const bottom = Number(crop.bottom) || 0;
        const left = Number(crop.left) || 0;
        const right = Number(crop.right) || 0;
        if (top !== 0 || bottom !== 0 || left !== 0 || right !== 0) {
          pdfCrop = { top, bottom, left, right };
        }
      }
      const ocrLangKey =
        this.props.currentBook.description.indexOf("scanned") > -1
          ? "scannedOcrLang"
          : "textOcrLang";
      const logicalPaginationWidth = getLogicalPaginationSpreadWidth(
        document.body.clientWidth,
        this.props.scale,
        Number.parseInt(this.props.margin || "0", 10),
      );
      let rendition = BookHelper.getRendition(
        result,
        {
          format: isCacheExsit ? "CACHE" : format,
          readerMode: this.props.readerMode,
          logicalPaginationWidth,
          charset: this.props.currentBook.charset,
          animation: ConfigService.getReaderConfig("animation") || "none",
          convertChinese: ConfigService.getReaderConfig("convertChinese"),
          bookLayout: ConfigService.getReaderConfig("bookLayout") || "",
          textRules: getTextRules(this.props.currentBook.key),
          codeHighlight: ConfigService.getReaderConfig("codeHighlight") || "",
          parserRegex: getParserRegex(
            this.props.currentBook.format,
            this.props.currentBook.key
          ),
          fullTranslationMode:
            ConfigService.getAllListConfig("fullTranslationBooks").includes(
              this.props.currentBook.key
            ) && this.props.isAuthed
              ? ConfigService.getReaderConfig("fullTranslationMode")
              : "no",
          textOrientation: ConfigService.getReaderConfig("textOrientation"),
          isDarkMode:
            ConfigService.getReaderConfig("backgroundColor") ===
            "rgba(44,47,49,1)"
              ? "yes"
              : "no",
          backgroundColor: ConfigService.getReaderConfig("backgroundColor"),
          isMobile: "no",
          isIndent: ConfigService.getReaderConfig("isIndent"),
          isHyphenation: ConfigService.getReaderConfig("isHyphenation"),
          isStartFromEven: ConfigService.getReaderConfig("isStartFromEven"),
          isAllowScript: ConfigService.getReaderConfig("isAllowScript"),
          isBionic: ConfigService.getReaderConfig("isBionic"),
          password: getPdfPassword(this.props.currentBook),
          pdfCrop,
          scale: parseFloat(this.props.scale),
          isConvertPDF: ConfigService.getAllListConfig(
            "convertPDFBooks"
          ).includes(this.props.currentBook.key)
            ? "yes"
            : "no",
          ocrLang: getDefaultOcrLang(
            getDefaultOcrEngine(this.props.currentBook),
            this.props.currentBook
          ),
          externalWorker: {
            recognize:
              getDefaultOcrEngine(this.props.currentBook) === "system-ocr"
                ? parseWithSystemOCR
                : ConfigService.getReaderConfig(ocrLangKey) === "accurate"
                  ? getOcrResultV2
                  : getOcrResult,
          },
          ocrEngine: getDefaultOcrEngine(this.props.currentBook),
          serverRegion:
            getServerRegion() === "china" && this.props.isAuthed
              ? "china"
              : "global",
          paraSpacingValue:
            ConfigService.getReaderConfig("paraSpacingValue") || "1.5",
          titleSizeValue:
            ConfigService.getReaderConfig("titleSizeValue") || "1.2",
          isScannedPDF:
            this.props.currentBook.description.indexOf("scanned") > -1
              ? "yes"
              : "no",
          brushColor: ConfigService.getReaderConfig("brushColor") || "#FF0000",
          brushWidth: parseFloat(
            ConfigService.getReaderConfig("brushWidth") || BRUSH_WIDTHS[1] + ""
          ),
          isKeepPDFBackground: ConfigService.getReaderConfig(
            "isKeepPDFBackground"
          ),
        },
        Kookit
      );
      // Fetch/parse may finish after navigation has unmounted the reading surface.
      if (!pageArea.isConnected || document.getElementById("page-area") !== pageArea) return;
      if (this.props.currentBook.format === "TXT") {
        let bookLocation = ConfigService.getObjectConfig(
          this.props.currentBook.key,
          "recordLocation",
          {}
        );
        await rendition.renderTo(
          pageArea,
          bookLocation
        );
      } else {
        await rendition.renderTo(pageArea);
      }

      try {
        await this.handleRest(rendition);
      } finally {
        delete pageArea.dataset.readerRestoring;
      }
      this.props.handleReadingState(true);

      ConfigService.setListConfig(this.props.currentBook.key, "recentBooks");
      document.title = name + " - " + READER_CENTER_PRODUCT.name;
    });
  };

  handleRest = async (rendition: any) => {
    htmlMouseEvent(
      rendition,
      this.props.currentBook.key,
      this.props.readerMode,
      this.props.currentBook.format,
      this.props.handleScale,
      this.props.renderBookFunc
    );
    let chapters = rendition.getChapter();
    let chapterDocs = rendition.getChapterDoc();
    let flattenChapters = rendition.flatChapter(chapters);
    this.props.handleHtmlBook({
      key: this.props.currentBook.key,
      chapters,
      flattenChapters,
      rendition: rendition,
    });
    this.setState({ rendition },()=>{void this.refreshWeRead();});
    if (
      this.props.currentBook.format === "PDF" &&
      !ConfigService.getAllListConfig("convertPDFBooks").includes(
        this.props.currentBook.key
      )
    ) {
      //ignore
    } else {
      StyleUtil.addDefaultCss(this.props.currentBook.key);
      await StyleUtil.applyReaderFonts(rendition);
    }

    let bookLocation: {
      text: string;
      count: string;
      chapterTitle: string;
      chapterDocIndex: string;
      chapterHref: string;
      percentage: string;
      cfi: string;
      page: string;
      xpath: string;
    } = ConfigService.getObjectConfig(
      this.props.currentBook.key,
      "recordLocation",
      {}
    );
    if (chapterDocs.length > 0) {
      if (
        ConfigService.getReaderConfig("isEnableKoReaderSync") === "yes" &&
        bookLocation.xpath
      ) {
        await rendition.goToXpath(bookLocation.xpath);
      } else {
        await rendition.goToPosition(
          JSON.stringify({
            text: bookLocation.text || "",
            chapterTitle: bookLocation.chapterTitle || "",
            page: bookLocation.page || "",
            chapterDocIndex: bookLocation.chapterDocIndex || 0,
            chapterHref: bookLocation.chapterHref || "",
            count: bookLocation.hasOwnProperty("cfi")
              ? "ignore"
              : bookLocation.count || 0,
            percentage: bookLocation.percentage,
            cfi: bookLocation.cfi,
            isFirst: true,
          })
        );
      }
    }
    // The first restore finishes before the rendered listener is registered.
    // Publish its chapter now, so the page heading is correct on first open.
    this.props.handleCurrentChapter(rendition.getPosition()?.chapterTitle || "");
    rendition.on("rendered", async () => {
      this.handleLocation();
      let bookLocation: {
        text: string;
        count: string;
        chapterTitle: string;
        chapterDocIndex: string;
        chapterHref: string;
      } = ConfigService.getObjectConfig(
        this.props.currentBook.key,
        "recordLocation",
        {}
      );

      let chapter =
        bookLocation.chapterTitle ||
        (this.props.htmlBook && this.props.htmlBook.flattenChapters[0]
          ? ""
          : "Unknown chapter");
      let chapterDocIndex = 0;
      if (bookLocation.chapterDocIndex) {
        chapterDocIndex = parseInt(bookLocation.chapterDocIndex);
      } else {
        chapterDocIndex =
          bookLocation.chapterTitle && this.props.htmlBook
            ? _.findLastIndex(
                this.props.htmlBook.flattenChapters.map((item) => {
                  item.label = item.label.trim();
                  return item;
                }),
                {
                  label: bookLocation.chapterTitle.trim(),
                }
              )
            : 0;
      }
      this.props.handleCurrentChapter(chapter);
      this.props.handleCurrentChapterIndex(chapterDocIndex);

      this.setState({
        chapter,
        chapterDocIndex,
      });
      if (
        this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        )
      ) {
        //ignore
      } else {
        StyleUtil.addDefaultCss(this.props.currentBook.key);
        await StyleUtil.applyReaderFonts(rendition);
      }
      // rendition.tranformText();
      this.handleBindGesture();
      await this.handleHighlight(rendition);
      this.renderGate.lock();
      setTimeout(() => {
        if (this.renderGate.unlock()) {
          this.handleRenderBook();
        }
      }, 1000);
      return false;
    });
    if (
      this.props.currentBook.format === "TXT" &&
      rendition.format !== "CACHE"
    ) {
      if (
        flattenChapters.length > 0 &&
        flattenChapters[0].label === "Chapter 0"
      ) {
        return;
      }
      setTimeout(async () => {
        await rendition.refreshContent();
        let chapters = rendition.getChapter();
        let flattenChapters = rendition.flatChapter(chapters);
        this.props.handleHtmlBook({
          key: this.props.currentBook.key,
          chapters,
          flattenChapters,
          rendition: rendition,
        });
      }, 1000);
    }
  };

  handleLocation = () => {
    if (!this.props.htmlBook) {
      return;
    }
    let position = this.props.htmlBook.rendition.getPosition();
    ConfigService.setObjectConfig(
      this.props.currentBook.key,
      position,
      "recordLocation"
    );
  };
  handleBindGesture = () => {
    this.selectionEventCleanups.forEach(cleanup => cleanup());
    this.selectionEventCleanups = [];
    let docs = getIframeDoc(
      this.props.currentBook.format,
      this.props.currentBook.key
    );
    for (let i = 0; i < docs.length; i++) {
      let doc = docs[i];
      if (!doc) continue;
      doc.addEventListener("keydown", this.props.handleReaderKeyDown);
      bindReaderSurfaceClick(doc, this.props.handleReadingSurfaceClick);
      bindReaderSurfacePointerDown(
        doc,
        this.props.handleReadingSurfacePointerDown
      );
      this.selectionEventCleanups.push(subscribeSelectionEvents(doc, (event, selection) => {
        if (
          this.props.currentBook.format === "PDF" &&
          !ConfigService.getAllListConfig("convertPDFBooks").includes(
            this.props.currentBook.key
          )
        ) {
          let ownerDoc = (event.target as HTMLElement)?.ownerDocument || doc;
          let targetIframe = ownerDoc?.defaultView?.frameElement;
          let id = targetIframe?.getAttribute("id") || "";
          let chapterDocIndex = id ? parseInt(id.split("-").reverse()[0]) : 0;
          this.setState({ chapterDocIndex });
        }


        this.props.handleNoteKey("");
        var rect = selection.getRangeAt(0).getBoundingClientRect();
        this.setState({ rect });
      }, () => !this.props.isOpenMenu || this.props.menuMode === "menu"));
      doc.addEventListener("contextmenu", (event) => {
        // Reader Center uses pointer selection for the contextual toolbar.
        // Right click must never be a second, competing way to open it.
        if (document.location.href.indexOf("localhost") === -1) {
          event.preventDefault();
        }
      });
    }
  };
  render() {
    return (
      <>
        {this.props.htmlBook ? (
          <PopupMenu
            {...({
              rendition: this.props.htmlBook.rendition,
              rect: this.state.rect,
              chapterDocIndex: this.state.chapterDocIndex,
              chapter: this.state.chapter,
            } as any)}
          />
        ) : null}
        {this.props.htmlBook ? (
          <PopupRefer
            {...({
              rendition: this.props.htmlBook.rendition,
              chapterDocIndex: this.state.chapterDocIndex,
            } as any)}
          />
        ) : null}
        {this.props.isOpenMenu &&
        this.props.htmlBook &&
        (this.props.menuMode === "dict" ||
          this.props.menuMode === "trans" ||
          this.props.menuMode === "note") ? (
          <PopupBox
            {...({
              rendition: this.props.htmlBook.rendition,
              rect: this.state.rect,
              chapterDocIndex: this.state.chapterDocIndex,
              chapter: this.state.chapter,
              handleExistingHighlightClick: this.handleExistingHighlightClick,
            } as any)}
          />
        ) : null}
        {this.props.htmlBook && this.props.currentBook.format !== "PDF" && (
          <ImageViewer
            {...({
              isShow: this.props.isShow,
              rendition: this.props.htmlBook.rendition,
              handleEnterReader: this.props.handleEnterReader,
              handleLeaveReader: this.props.handleLeaveReader,
            } as any)}
          />
        )}
        <div
          className={
            this.props.readerMode === "scroll"
              ? "html-viewer-page scrolling-html-viewer-page"
              : "html-viewer-page"
          }
          id="page-area"
          style={
            this.props.readerMode === "scroll" &&
            document.body.clientWidth >= 570
              ? {
                  // marginLeft: this.state.pageOffset,
                  // marginRight: this.state.pageOffset,
                  paddingLeft: "0px",
                  paddingRight: "0px",
                  left: this.state.pageOffset,
                  width: this.state.pageWidth,
                }
              : {
                  left: this.state.pageOffset,
                  width: this.state.pageWidth,
                }
          }
        ></div>
        <PageWidget />
        {this.props.isHideBackground ? null : this.props.currentBook.key ? (
          <Background />
        ) : null}
      </>
    );
  }
}
export default withRouter(Viewer as any);
