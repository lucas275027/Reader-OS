import {restoreSyncedBook as restoreBook} from '../../../utils/reader/readerStateSync';
import React from "react";
import {BookActions} from "../../../reader-ui/library/BookActions";
import {createLibraryCommands} from "../../../reader-ui/adapters/libraryCommands";
import { Trans } from "react-i18next";
import { connect } from "react-redux";
import { withTranslation } from "react-i18next";
import { withRouter } from "react-router-dom";
import toast from "react-hot-toast";
import { saveAs } from "file-saver";
import { isElectron } from "react-device-detect";
import BookUtil from "../../../utils/file/bookUtil";
import CoverUtil from "../../../utils/file/coverUtil";
import {
  exportDictionaryHistory,
  exportHighlights,
  exportNotes,
  getBookName,
} from "../../../utils/file/export";
import DatabaseService from "../../../utils/storage/databaseService";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import * as Kookit from "../../../assets/lib/kookit.min";
import {
  getPdfPassword,
  getStorageLocation,
  getTextRules,
} from "../../../utils/common";
import { BookHelper } from "../../../assets/lib/kookit.min";
import {
  handleEditDialog,
  handleDeleteDialog,
  handleSelectBook,
  handleAddDialog,
  handleSelectedBooks,
  handleActionDialog,
  handleReadingBook,
  handleFetchBooks,
  handleDetailDialog,
  handleRefreshBookCover,
} from "../../../store/actions";
import { stateType } from "../../../store";

declare var window: any;

type ExportFormat = "csv" | "md" | "txt" | "html" | "pdf";
type ExportKind = "notes" | "highlights";

interface ReaderBookActionMenuOwnProps {
  book: any;
  children: React.ReactElement;
  onDetails?: (trigger: HTMLElement | null) => void;
}

const ReaderBookActionMenu: React.FC<any> = (props) => {
  const book = props.book;

  const closeMenu = () => {
    props.handleActionDialog(false);
  };

  const openBookCommand = (callback: () => void) => {
    props.handleReadingBook(book);
    callback();
    closeMenu();
  };


  const isFavoriteBook =
    ConfigService.getAllListConfig("favoriteBooks").indexOf(book.key) > -1;
  const isTopBook =
    ConfigService.getAllListConfig("topBooks").indexOf(book.key) > -1;

  const handleFavorite = () => {
    if (isFavoriteBook) {
      ConfigService.deleteListConfig(book.key, "favoriteBooks");
      if (
        Object.keys(ConfigService.getAllListConfig("favoriteBooks")).length ===
          0 &&
        props.mode === "favorite"
      ) {
        props.history.push("/manager/empty");
      }
      toast.success(props.t("Cancellation successful"));
    } else {
      ConfigService.setListConfig(book.key, "favoriteBooks");
      toast.success(props.t("Addition successful"));
    }
    props.handleFetchBooks();
    closeMenu();
  };

  const handleTop = () => {
    if (isTopBook) {
      ConfigService.deleteListConfig(book.key, "topBooks");
      toast.success(props.t("Cancellation successful"));
    } else {
      ConfigService.setListConfig(book.key, "topBooks");
      toast.success(props.t("Addition successful"));
    }
    props.handleFetchBooks();
    closeMenu();
  };

  const handleRestore = async () => {
    try{await restoreBook(book.key);}catch(e){toast.error(e instanceof Error?e.message:"恢复失败");return;}
    toast.success(props.t("Restore successful"));
    props.handleFetchBooks();
    closeMenu();
  };

  const handleMarkFinished = () => {
    const existing = ConfigService.getObjectConfig(
      book.key,
      "recordLocation",
      {}
    );
    ConfigService.setObjectConfig(
      book.key,
      { ...existing, percentage: "1" },
      "recordLocation"
    );
    toast.success(props.t("Modification successful"));
    props.handleRefreshBookCover(book.key);
    props.handleFetchBooks();
    closeMenu();
  };

  const handleMarkUnread = () => {
    ConfigService.deleteObjectConfig(book.key, "recordLocation");
    toast.success(props.t("Modification successful"));
    props.handleRefreshBookCover(book.key);
    props.handleFetchBooks();
    closeMenu();
  };

  const exportAnnotations = async (
    kind: ExportKind,
    format: ExportFormat
  ) => {
    const books = await DatabaseService.getAllRecords("books");
    const notes = await DatabaseService.getRecordsByBookKey(book.key, "notes");
    const filtered =
      kind === "notes"
        ? notes.filter(
            (note: any) =>
              note.notes && note.notes.length > 0 && note.notes !== "annotation"
          )
        : notes.filter((note: any) => note.notes === "");
    if (filtered.length === 0) {
      throw new Error(props.t("Nothing to export"));
    }
    const exportFn = kind === "notes" ? exportNotes : exportHighlights;
    await exportFn(filtered, books, format);
    toast.success(props.t("Export successful"));
    closeMenu();
  };

  const exportBook = async () => {
    const result = await BookUtil.fetchBook(
      book.key,
      book.format.toLowerCase(),
      true,
      book.path
    );
    if (typeof result === "boolean") throw new Error("无法读取图书文件");
    saveAs(new Blob([result]), getBookName(book));
    toast.success(props.t("Export successful"));
    closeMenu();
  };

  const exportCover = async () => {
    const exists = await CoverUtil.isCoverExist(book);
    if (!exists) {
      throw new Error(props.t("Nothing to export"));
    }
    const cover = await CoverUtil.getCover(book);
    if (cover.startsWith("blob:")) {
      saveAs(cover, `${book.name}.jpg`);
    } else if (cover.startsWith("data:")) {
      const mimeMatch = cover.match(/data:(image\/\w+);base64,/);
      const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
      const ext = mime.split("/")[1] || "jpg";
      const base64Data = cover.split("base64,")[1];
      const bytes = Uint8Array.from(atob(base64Data), (value) =>
        value.charCodeAt(0)
      );
      saveAs(
        new Blob([bytes], { type: mime }),
        `${book.name}.${ext}`
      );
    } else if (isElectron) {
      const fs = window.require("fs");
      const ext = cover.split(".").pop() || "jpg";
      const buffer = fs.readFileSync(cover);
      saveAs(
        new Blob([buffer], { type: `image/${ext}` }),
        `${book.name}.${ext}`
      );
    }
    toast.success(props.t("Export successful"));
    closeMenu();
  };

  const exportDictionary = async () => {
    const dictHistory = await DatabaseService.getRecordsByBookKey(
      book.key,
      "words"
    );
    const books = await DatabaseService.getAllRecords("books");
    if (dictHistory.length === 0) {
      throw new Error(props.t("Nothing to export"));
    }
    exportDictionaryHistory(dictHistory, books);
    toast.success(props.t("Export successful"));
    closeMenu();
  };

  const preCacheBook = async () => {
    if (book.format === "PDF") {
      throw new Error(props.t("Not supported yet"));
    }
    toast(props.t("Pre-caching"));
    const result = await BookUtil.fetchBook(
      book.key,
      book.format.toLowerCase(),
      true,
      book.path
    );
    const rendition = BookHelper.getRendition(
      result,
      {
        format: book.format,
        readerMode: "",
        charset: book.charset,
        animation: ConfigService.getReaderConfig("animation") || "none",
        convertChinese: ConfigService.getReaderConfig("convertChinese"),
        bookLayout: ConfigService.getReaderConfig("bookLayout"),
        textRules: getTextRules(book.key),
        codeHighlight: ConfigService.getReaderConfig("codeHighlight") || "",
        fullTranslationMode: "no",
        textOrientation: ConfigService.getReaderConfig("textOrientation"),
        parserRegex: "",
        isDarkMode: "no",
        isMobile: "no",
        password: getPdfPassword(book),
        isScannedPDF: "no",
        isKeepPDFBackground: "no",
      },
      Kookit
    );
    const cache = await rendition.preCache(result);
    if (cache !== "err" && cache) {
      await BookUtil.addBook(`cache-${book.key}`, "zip", cache);
      toast.success(props.t("Pre-caching successful"), { id: "add-book" });
    } else {
      throw new Error(props.t("Pre-caching failed"));
    }
    closeMenu();
  };

  const deletePreCache = async () => {
    await BookUtil.deleteBook(`cache-${book.key}`, "zip");
    toast.success(props.t("Deletion successful"));
    closeMenu();
  };

  const copyBookLink = async () => {
    await navigator.clipboard.writeText(
      `koodo-reader://open-book?bookKey=${book.key}`
    );
    toast.success(props.t("Copied"));
    closeMenu();
  };

  const locateInFolder = () => {
    const fs = window.require("fs");
    const path = window.require("path");
    const localBookPath = book.path;
    const libraryBookPath = path.join(
      getStorageLocation() || "",
      "book",
      `${book.key}.${book.format.toLowerCase()}`
    );
    if (
      !fs.existsSync(localBookPath) &&
      !fs.existsSync(libraryBookPath)
    ) {
      throw new Error(props.t("No path found for this book"));
    }
    const { ipcRenderer } = window.require("electron");
    ipcRenderer.invoke("open-explorer-folder", {
      path: fs.existsSync(localBookPath) ? localBookPath : libraryBookPath,
      isFolder: false,
    });
    closeMenu();
  };

  const commands = createLibraryCommands(book.key, async (_key, id, payload) => {
    switch (id) {
      case "read": props.handleReadingBook(book); BookUtil.redirectBook(book); return;
      case "favorite": return handleFavorite();
      case "pin": return handleTop();
      case "restore": return handleRestore();
      case "shelf": return openBookCommand(() => props.handleAddDialog(true));
      case "edit": return openBookCommand(() => props.handleEditDialog(true));
      case "delete": return openBookCommand(() => props.handleDeleteDialog(true));
      case "details": return openBookCommand(() => props.handleDetailDialog(true));
      case "select": props.handleSelectBook(true); props.handleSelectedBooks([book.key]); closeMenu(); return;
      case "read-finished": return handleMarkFinished();
      case "read-unread": return handleMarkUnread();
      case "pre-cache": return preCacheBook();
      case "delete-cache": return deletePreCache();
      case "copy-link": return copyBookLink();
      case "locate": if (!isElectron) throw new Error("当前平台不支持定位文件"); return locateInFolder();
      case "export":
        if (payload!.kind === "original") return exportBook();
        if (payload!.kind === "cover") return exportCover();
        if (payload!.kind === "dictionary") return exportDictionary();
        return exportAnnotations(payload!.kind, payload!.format!);
    }
  });
  return <BookActions onDetails={props.onDetails} key={book.key} trigger={props.children} bookKey={book.key} bookName={book.name} favorite={isFavoriteBook} pinned={isTopBook} trash={props.mode === "trash"} format={book.format} canLocate={isElectron} execute={commands.executeBookCommand}/>;
};

const mapStateToProps = (state: stateType) => ({
  mode: state.sidebar.mode,
});

const actionCreator = {
  handleEditDialog,
  handleAddDialog,
  handleDeleteDialog,
  handleReadingBook,
  handleActionDialog,
  handleFetchBooks,
  handleDetailDialog,
  handleSelectBook,
  handleSelectedBooks,
  handleRefreshBookCover,
};

export default connect(
  mapStateToProps,
  actionCreator
)(withTranslation()(withRouter(ReaderBookActionMenu as any) as any) as any) as React.ComponentType<ReaderBookActionMenuOwnProps>;
