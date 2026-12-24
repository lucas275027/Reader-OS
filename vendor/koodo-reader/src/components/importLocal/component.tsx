import {applyReaderStates,applyImportedBookState,startReaderStateSync,restoreSyncedBook} from '../../utils/reader/readerStateSync';
import {readVaultExcludedHashes,allowVaultBook} from '../../utils/reader/vaultBookExclusions';
import {runImportStage, type ImportProgress} from '../../reader-ui/adapters/importStage';
import {applyMetadataSnapshot,withMetadataLock} from '../../utils/reader/bookMetadataSync';
import React from "react";
import {selectNativeImportFiles,materializeNativeImportFile} from "../../reader-ui/adapters/nativeImportFiles";
import {importUiFile} from "../../reader-ui/adapters/importCommands";
import {ImportWorkspace} from "../../reader-ui/imports/ImportWorkspace";
import BookModel from "../../models/Book";
import * as Kookit from "../../assets/lib/kookit.min";
import { ImportLocalProps, ImportLocalState } from "./interface";
import { isElectron } from "react-device-detect";
import { withRouter } from "react-router-dom";
import BookUtil from "../../utils/file/bookUtil";
import toast from "react-hot-toast";
import DOMPurify from "dompurify";
import {
  ConfigService,
} from "../../assets/lib/kookit-extra-browser.min";
import CoverUtil from "../../utils/file/coverUtil";
import { Readability } from "@mozilla/readability";
import {
  calculateFileMD5,
  fetchFileFromPath,
  getTextRules,
  supportedFormats,
} from "../../utils/common";
import DatabaseService from "../../utils/storage/databaseService";
import { BookHelper } from "../../assets/lib/kookit.min";
import {
  MISSING_BOOKS_KEY,
  planVaultImports,
  reconcileVaultInventory,
} from "../../utils/reader/vaultInventory";

declare var window: any;
let clickFilePath = "";

export class ImportLocal extends React.Component<ImportLocalProps, ImportLocalState> {
  nativeFocusHandler:(()=>void)|null=null;
  nativeUrlHandler:((_event:any,config:any)=>void)|null=null;
  private vaultQueue: Promise<unknown> = Promise.resolve();
  private vaultPlan: string | null = null;
  private vaultMounted = false;
  private fileQueue: Promise<unknown> = Promise.resolve();
  handleVaultMessage = (event: MessageEvent) => {
    if (
      event.source !== window.parent ||
      window.parent === window ||
      event.data?.type !== "reader-center:vault-sync"
    )
      return;
    const data = event.data;
    if (typeof data.requestId !== "string" || data.requestId.length > 120)
      return;
    const origin = event.origin;
    this.vaultQueue = this.vaultQueue
      .then(async () => {
        if (!this.vaultMounted)
          throw new Error("Bookshelf closed; refresh deferred");
        let result: any = {};
        if(data.action === "reader-state") {
          await applyReaderStates(data.states,data.phase);
          this.props.handleFetchBooks();
        } else if(data.action === "metadata") {
          await withMetadataLock(async()=>{
          const books=await DatabaseService.getAllRecords("books");
          const updated=applyMetadataSnapshot(books,data.metadata);
          for(let i=0;i<books.length;i++)if(updated[i]!==books[i]){
            await CoverUtil.addCover(updated[i]);
            await DatabaseService.updateRecord(updated[i],"books");
          }
          this.props.handleFetchBooks();
          window.dispatchEvent(new CustomEvent("reader-center:inventory-updated",{detail:{conflicts:updated.filter(b=>b.readerMetadataConflicts?.length>1).length}}));
          });
        } else if (data.action === "plan") {
          this.vaultPlan = null;
          result = {
            needed: planVaultImports(
              await DatabaseService.getAllRecords("books"),
              data.entries,
              readVaultExcludedHashes(ConfigService)
            ),
          };
          this.vaultPlan = JSON.stringify(data.entries);
        } else if (
          data.action === "import" &&
          this.vaultPlan &&
          Array.isArray(data.files)
        ) {
          for (const payload of data.files) {
            if (!this.vaultMounted)
              throw new Error("Bookshelf closed; refresh deferred");
            const file = Object.defineProperty(
              new File([payload.data], payload.name),
              "readerCenterImportSource",
              { value: "vault-sync" }
            );
            await this.getMd5WithBrowser(file);
            const hash = await calculateFileMD5(file);
            if (!(await BookUtil.getBookByMd5(hash)) && !readVaultExcludedHashes(ConfigService).includes(hash))
              throw new Error("图书导入失败，保留原书架：" + payload.name);
          }
        } else if (
          data.action === "commit" &&
          this.vaultPlan === JSON.stringify(data.entries)
        ) {
          const missing = reconcileVaultInventory(
            await DatabaseService.getAllRecords("books"),
            data.entries,
            readVaultExcludedHashes(ConfigService)
          );
          if (!this.vaultMounted)
            throw new Error("Bookshelf closed; refresh deferred");
          ConfigService.setItem(MISSING_BOOKS_KEY, JSON.stringify(missing));
          this.vaultPlan = null;
          this.props.handleFetchBooks();
          window.dispatchEvent(new Event("reader-center:inventory-updated"));
        } else throw new Error("Invalid vault refresh request");
        window.parent.postMessage(
          {
            type: "reader-center:vault-reply",
            requestId: data.requestId,
            result,
          },
          origin
        );
      })
      .catch((error) => {
        this.vaultPlan = null;
        window.parent.postMessage(
          {
            type: "reader-center:vault-reply",
            requestId: data.requestId,
            error: String(error instanceof Error ? error.message : error),
          },
          origin
        );
      });
  };

  constructor(props: ImportLocalProps) {
    super(props);
    this.state = {
      isOpenFile: false,
      width: document.body.clientWidth,
      isMoreOptionsVisible: false,
    };
  }
  componentDidMount() {
    this.vaultMounted = true;
    startReaderStateSync();
    window.addEventListener("message", this.handleVaultMessage);
    if (window.parent !== window)
      window.parent.postMessage({ type: "reader-center:refresh-library" }, "*");
    if (isElectron) {
      const { ipcRenderer } = window.require("electron");
      if (!ConfigService.getItem("storageLocation")) {
        ConfigService.setItem(
          "storageLocation",
          ipcRenderer.sendSync("storage-location", "ping")
        );
      }

      const filePath = ipcRenderer.sendSync("get-file-data");
      if (filePath && filePath !== ".") {
        this.handleFilePath(filePath);
      }
      this.nativeFocusHandler = () => {const filePath=ipcRenderer.sendSync("get-file-data");if(filePath&&filePath!==".")this.handleFilePath(filePath);};
      window.addEventListener("focus",this.nativeFocusHandler);
      this.nativeUrlHandler = (_event:any,config:any) => {if(typeof config?.url==='string')this.handleURLImport(config.url).catch(error=>toast.error(error instanceof Error?error.message:'链接导入失败'));};
      ipcRenderer.on("import-url-from-link",this.nativeUrlHandler);
    }
    this.props.handleImportBookFunc(this.importUiFile);
  }
  componentWillUnmount() {
    this.vaultMounted = false;
    window.removeEventListener("message", this.handleVaultMessage);
    if (window.parent !== window)
      window.parent.postMessage({ type: "reader-center:library-closed" }, "*");
    if(this.nativeFocusHandler)window.removeEventListener('focus',this.nativeFocusHandler);
    if(isElectron&&this.nativeUrlHandler)window.require('electron').ipcRenderer.removeListener('import-url-from-link',this.nativeUrlHandler);
  }

  handleFilePath = async (filePath: string) => {
    clickFilePath = filePath;
    let md5 = await calculateFileMD5(await fetchFileFromPath(filePath));

    let repeatBook: BookModel | null = await BookUtil.getBookByMd5(md5);
    if (repeatBook) {
      this.handleJump(repeatBook);
      return;
    }

    const fileTemp = await fetchFileFromPath(filePath);

    this.setState({ isOpenFile: true }, async () => {
      await this.getMd5WithBrowser(fileTemp);
    });
  };
  handleJump = (book: BookModel) => {
    ConfigService.setItem("tempBook", JSON.stringify(book));
    BookUtil.redirectBook(book);
    this.props.history.push("/manager/home");
  };
  handleAddBook = async (book: BookModel, buffer: ArrayBuffer, automatic = false) => {
    if (automatic) {
      if(readVaultExcludedHashes(ConfigService).includes(book.md5))return;
      await BookUtil.addBook(book.key, book.format.toLowerCase(), buffer);
      await CoverUtil.addCover(book);
      if(readVaultExcludedHashes(ConfigService).includes(book.md5))return;
      applyImportedBookState(book);
      await DatabaseService.saveRecord(book, "books");
      if(readVaultExcludedHashes(ConfigService).includes(book.md5)){
        await DatabaseService.deleteRecord(book.key,"books");
      }
      this.props.handleFetchBooks();
      return;
    }
    toast.loading(this.props.t("Importing") + ": " + book.name.substring(0, 50), {id:"add-book"});
    let isImportPath=ConfigService.getReaderConfig("isImportPath")==="yes";
    if(isElectron&&isImportPath){const fs=window.require("fs");if(!book.path||!fs.existsSync(book.path))isImportPath=false;}
    if(this.state.isOpenFile){
      if(ConfigService.getReaderConfig("isPreventAdd")==="yes"){
        this.handleJump(book);this.setState({isOpenFile:false});toast.dismiss("add-book");return;
      }
      if(this.props.isAuthed&&ConfigService.getItem("defaultSyncOption")){
        await BookUtil.addBook(book.key,book.format.toLowerCase(),buffer);await CoverUtil.addCover(book);
      }else if(isImportPath)await CoverUtil.addCover(book);
      else{await BookUtil.addBook(book.key,book.format.toLowerCase(),buffer);await CoverUtil.addCover(book);}
    }else{
      if(!isImportPath||(this.props.isAuthed&&ConfigService.getItem("defaultSyncOption")))await BookUtil.addBook(book.key,book.format.toLowerCase(),buffer);
      await CoverUtil.addCover(book);
    }
    await DatabaseService.saveRecord(book,"books");
    this.props.handleReadingBook(book);
    ConfigService.setListConfig(book.key,"recentBooks");
    this.props.handleFetchBooks();
    if(this.props.mode==="shelf")ConfigService.setMapConfig(this.props.shelfTitle,book.key,"shelfList");
    toast.success(this.props.t("Addition successful")+": "+book.name.substring(0,50),{id:"add-book"});
    setTimeout(()=>{if(!this.vaultMounted)return;this.state.isOpenFile&&this.handleJump(book);if(ConfigService.getReaderConfig("isOpenInMain")==="yes"&&this.state.isOpenFile){this.setState({isOpenFile:false});return;}this.setState({isOpenFile:false});this.props.history.push("/manager/home");},100);
  };

  getMd5WithBrowser = (file: any): Promise<void> => {
    const result = this.fileQueue.then(() => this.importFileNow(file));
    this.fileQueue = result.catch(() => undefined);
    return result;
  };
  private importFileNow = async (file: any) => {
    try {
      const md5 = await runImportStage(file, "校验图书文件", () => calculateFileMD5(file));
      if (!md5) {
        throw new Error(this.props.t("Import failed") + ": " + file.name);
      }
      if(file.readerCenterImportSource === "vault-sync" && readVaultExcludedHashes(ConfigService).includes(md5))return;
      await this.handleBook(file, md5);
    } catch (error) {
      // The host must receive failure, not a false successful acknowledgement.
      if (file.readerCenterImportSource === "vault-sync" || file.readerCenterImportSource === "ui-task") throw error;
      toast.error(error instanceof Error ? error.message : String(error));
      console.error(error);
    }
  };

  handleBook = async (file: any, md5: string) => {
    let extension = (file.name as string)
      .split(".")
      .reverse()[0]
      .toLocaleLowerCase();
    let bookName = file.name.substr(0, file.name.length - extension.length - 1);
    let result: BookModel;
    const repeatBook: BookModel | null = await BookUtil.getBookByMd5(md5);
    return new Promise<void>((resolve, reject) => {
      let isRepeat = false;
      if (repeatBook) {
        // Host vault scans are reconciliation, not a user asking to import again.
        // Keep existing books (including trash) untouched and manual warnings intact.
        if (file.readerCenterImportSource === "vault-sync") return resolve();
        isRepeat = true;
        if (this.props.books && this.props.books.length > 0) {
          this.props.books.forEach((item) => {
            if (item.key === repeatBook!.key) {
              toast.error(this.props.t("Duplicate book"));
              return resolve();
            }
          });
        }
        if (this.props.deletedBooks && this.props.deletedBooks.length > 0) {
          this.props.deletedBooks.forEach((item) => {
            if (item.key === repeatBook!.key) {
              toast.error(this.props.t("Duplicate book in trash bin"));
              return resolve();
            }
          });
        }
        return resolve();
      }
      if (!isRepeat) {
        let reader = new FileReader();
        reader.onerror = () =>
          reject(reader.error || new Error("Book read failed"));
        reader.onabort = () => reject(new Error("Book read aborted"));
        reader.readAsArrayBuffer(file);

        reader.onload = async (e) => {
          if (!e.target) {
            console.error("e.target error", bookName);
            toast.error(this.props.t("Import failed") + ": " + bookName, {
              duration: 4000,
            });
            return resolve();
          }
          let reader = new FileReader();
          reader.onerror = () =>
            reject(reader.error || new Error("Book read failed"));
          reader.onabort = () => reject(new Error("Book read aborted"));
          reader.onload = async (event) => {
            const file_content = (event.target as any).result;
            let rendition: any;
            try {
              rendition = BookHelper.getRendition(
                file_content,
                {
                  format: extension.toUpperCase(),
                  readerMode: "",
                  charset: "",
                  animation:
                    ConfigService.getReaderConfig("animation") || "none",
                  convertChinese:
                    ConfigService.getReaderConfig("convertChinese"),
                  bookLayout: ConfigService.getReaderConfig("bookLayout"),
                  textRules: getTextRules(),
                  codeHighlight:
                    ConfigService.getReaderConfig("codeHighlight") || "",
                  fullTranslationMode: "no",
                  textOrientation:
                    ConfigService.getReaderConfig("textOrientation"),
                  parserRegex: "",
                  isDarkMode: "no",
                  isMobile: "no",
                  password: "",
                  isScannedPDF: "no",
                  isKeepPDFBackground: "no",
                },
                Kookit
              );
              result = await runImportStage(file, "解析书籍资料", () => BookHelper.generateBook(
                bookName,
                extension,
                md5,
                file.size,
                file.path || clickFilePath,
                file_content,
                rendition
              ));

            } catch (error) {
              if (file.readerCenterImportSource === "vault-sync" || file.readerCenterImportSource === "ui-task")
                return reject(error);
              console.error(error, bookName);
              toast.error(this.props.t("Import failed") + ": " + bookName, {
                duration: 4000,
              });
              return resolve();
            }

            clickFilePath = "";

            // get metadata failed
            if (!result || !result.key) {
              if (file.readerCenterImportSource === "vault-sync" || file.readerCenterImportSource === "ui-task")
                return reject(
                  new Error("Book metadata unavailable: " + bookName)
                );
              console.error("get metadata failed", bookName);
              toast.error(this.props.t("Import failed") + ": " + bookName, {
                duration: 4000,
              });
              return resolve();
            }
            try {
              file.readerCenterImportProgress?.("保存图书到书架");
              await this.handleAddBook(
                result as BookModel,
                file_content as ArrayBuffer,
                file.readerCenterImportSource === "vault-sync"
              );
            } catch (error) {
              return reject(error);
            }
            if (ConfigService.getReaderConfig("isPrecacheBook") === "yes" && extension !== "pdf") {
              // Whole-book caching expands every chapter; keep large imports on the normal on-demand reader path.
              if (file.size > 16 * 1024 * 1024) {
                file.readerCenterImportProgress?.("大文件已跳过全书预缓存，可直接打开阅读。", true);
              } else {
                try {
                  const cache = await runImportStage<ArrayBuffer | string>(file, "生成阅读缓存", () => rendition.preCache(file_content));
                  if (cache instanceof ArrayBuffer && cache.byteLength > 0) {
                    await BookUtil.addBook("cache-" + result.key, "zip", cache);
                  } else {
                    file.readerCenterImportProgress?.("预缓存未生成，图书已导入，可直接打开阅读。", true);
                  }
                } catch {
                  file.readerCenterImportProgress?.("预缓存未完成，图书已导入，可直接打开阅读。", true);
                }
              }
            }
            return resolve();
          };
          reader.readAsArrayBuffer(file);
        };
      }
    });
  };

  decodeHtmlEntities = (value: string) => {
    if (!value) return "";
    const doc = new DOMParser().parseFromString(value, "text/html");
    return doc.documentElement.textContent || value;
  };

  escapeHtml = (value: string) => {
    return (value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  makeUrlsAbsolute = (rootDoc: Document, baseUrl: string) => {
    const toAbs = (value: string | null) => {
      if (!value) return value;
      if (value.startsWith("data:")) return value;
      try {
        return new URL(value, baseUrl).toString();
      } catch {
        return value;
      }
    };

    rootDoc.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      const next = toAbs(href);
      if (next) a.setAttribute("href", next);
    });
    rootDoc.querySelectorAll("img[src]").forEach((img) => {
      const src = img.getAttribute("src");
      const next = toAbs(src);
      if (next) img.setAttribute("src", next);
    });
    ["data-src", "data-original", "data-lazy-src"].forEach((attr) => {
      rootDoc.querySelectorAll(`img[${attr}]`).forEach((img) => {
        const value = img.getAttribute(attr);
        const next = toAbs(value);
        if (next) img.setAttribute(attr, next);
      });
    });
    rootDoc.querySelectorAll("link[href]").forEach((l) => {
      const href = l.getAttribute("href");
      const next = toAbs(href);
      if (next) l.setAttribute("href", next);
    });
  };

  fetchImageAsDataUrl = async (imageUrl: string, signal?:AbortSignal): Promise<string | null> => {
    if (!imageUrl || imageUrl.startsWith("data:")) {
      return imageUrl || null;
    }
    if (imageUrl.startsWith("blob:")) {
      return null;
    }
    try {
      const response = await fetch(imageUrl,{signal});
      if (!response.ok) return null;
      const blob = await response.blob();
      const contentType = (
        response.headers.get("content-type") ||
        blob.type ||
        ""
      ).toLowerCase();
      if (contentType && !contentType.startsWith("image/")) {
        return null;
      }
      return await CoverUtil.blobToBase64(blob);
    } catch {
      return null;
    }
  };

  resolveImageUrl = (img: Element): string | null => {
    const candidates = [
      img.getAttribute("src"),
      img.getAttribute("data-src"),
      img.getAttribute("data-original"),
      img.getAttribute("data-lazy-src"),
    ].filter(Boolean) as string[];

    for (const value of candidates) {
      if (value.startsWith("data:")) {
        if (value.length > 200) return value;
        continue;
      }
      if (!value.startsWith("blob:")) return value;
    }
    return null;
  };

  embedImagesAsBase64 = async (rootDoc: Document, toastId: string, signal?:AbortSignal) => {
    const images = Array.from(rootDoc.querySelectorAll("img"));
    const total = images.length;
    if (total === 0) return;

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const imageUrl = this.resolveImageUrl(img);
      if (!imageUrl) continue;

      if (imageUrl.startsWith("data:")) {
        img.setAttribute("src", imageUrl);
        continue;
      }

      const dataUrl = await this.fetchImageAsDataUrl(imageUrl,signal);
      if (dataUrl) {
        img.setAttribute("src", dataUrl);
        img.removeAttribute("data-src");
        img.removeAttribute("data-original");
        img.removeAttribute("data-lazy-src");
        img.removeAttribute("srcset");
      }

      const pct = Math.round(((i + 1) / total) * 100);
      toast.loading(this.props.t("Downloading") + ": " + pct + "%", {
        id: toastId,
      });
    }
  };

  importHtmlFromURL = async (
    url: string,
    urlFileName: string,
    toastId: string,
    signal?:AbortSignal,
    onImportStart?:()=>void
  ) => {
    toast.loading(this.props.t("Downloading") + ": 0%", { id: toastId });
    const response = await fetch(url,{signal});
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = (
      response.headers.get("content-type") || ""
    ).toLowerCase();
    const looksLikeHtml =
      contentType.includes("text/html") ||
      contentType.includes("application/xhtml+xml") ||
      contentType.includes("text/plain") ||
      contentType.includes("application/xml") ||
      contentType.includes("text/xml") ||
      !contentType;

    if (!looksLikeHtml) {
      throw new Error(
        this.props.t("Unsupported file format") +
          ": " +
          (contentType || "unknown")
      );
    }

    const htmlText = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, "text/html");

    // 1) Try better main-content extraction (more aggressive clipping).
    let extracted: any = null;
    try {
      const reader = new Readability(doc as any);
      extracted = reader.parse();
    } catch (e) {
      extracted = null;
    }

    const rawTitle =
      extracted?.title ||
      doc.title ||
      (urlFileName || "book").replace(/\.[^/.]+$/, "") ||
      "book";
    const decodedTitle = this.decodeHtmlEntities(rawTitle).trim() || "book";

    // 2) Prefer extracted content; fallback to body html.
    const extractedContent = extracted?.content || doc.body?.innerHTML || "";

    // 3) Resolve relative links/images to absolute using the original URL.
    const contentDoc = parser.parseFromString(extractedContent, "text/html");
    if (contentDoc?.body) {
      this.makeUrlsAbsolute(contentDoc, url);
      await this.embedImagesAsBase64(contentDoc, toastId,signal);
    }

    // 4) Sanitize & rebuild as a standalone html "book" file.
    const sanitizedBody = DOMPurify.sanitize(
      contentDoc.body?.innerHTML || extractedContent,
      {
        USE_PROFILES: { html: true },
      }
    );

    const safeTitle = this.escapeHtml(decodedTitle);
    const finalHtmlFileName = `${decodedTitle.replace(/[/\\?%*:|"<>]/g, "-")}.html`;
    const finalHtml = `<!doctype html><html><head><meta charset="utf-8"/><title>${safeTitle}</title></head><body>${sanitizedBody}</body></html>`;

    const blob = new Blob([new TextEncoder().encode(finalHtml)], {
      type: "text/html",
    });
    const file: any = new File([blob], finalHtmlFileName);
    file.path = url; // Helps bookkeeping; works in Electron, no harm in browser.

    toast.dismiss(toastId);
    if(signal?.aborted)throw new Error('下载已取消');
    onImportStart?.();
    await this.importUiFile(file);
  };
  // Handle URL import
  handleURLImport = async (url:string,signal?:AbortSignal,onImportStart?:()=>void) => {
    if (!url || typeof url !== "string") return;
    const trimmedUrl = url.trim();
    if (
      !trimmedUrl.startsWith("http://") &&
      !trimmedUrl.startsWith("https://")
    ) {
      throw new Error(this.props.t("Please enter a valid http or https URL"));
    }
    let fileName = decodeURIComponent(
      trimmedUrl.split("?")[0].split("/").pop() || "book"
    );
    const ext = "." + fileName.split(".").pop()?.toLowerCase();
    const toastId = "url-download";
    if (
      !supportedFormats
        .filter((item) => item !== ".html" && item !== ".htm")
        .includes(ext)
    ) {
      try {
        await this.importHtmlFromURL(trimmedUrl, fileName, toastId,signal,onImportStart);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        toast.error(this.props.t("Import failed") + ": " + errorMessage, {
          id: toastId,
        });
        console.error("URL import error:", error);throw error;
      }
      return;
    }

    toast.loading(this.props.t("Downloading") + ": 0%", { id: toastId });
    try {
      const response = await fetch(trimmedUrl,{signal});
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const contentLength = response.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      const reader = response.body!.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (total > 0) {
          const percent = Math.round((received / total) * 100);
          toast.loading(this.props.t("Downloading") + ": " + percent + "%", {
            id: toastId,
          });
        } else {
          toast.loading(
            this.props.t("Downloading") +
              ": " +
              (received / 1024).toFixed(1) +
              " KB",
            { id: toastId }
          );
        }
      }
      toast.dismiss(toastId);
      const arrayBuffer = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) {
        arrayBuffer.set(chunk, offset);
        offset += chunk.length;
      }
      const blob = new Blob([arrayBuffer.buffer]);
      const file: any = new File([blob], fileName);
      if(signal?.aborted)throw new Error('下载已取消');
      onImportStart?.();
      await this.importUiFile(file);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error(this.props.t("Import failed") + ": " + errorMessage, {
        id: toastId,
      });
      console.error("URL import error:", error);throw error;
    }
  };
  importUiFile = async (file:File, onProgress?:ImportProgress) => {
    const content=isElectron?await materializeNativeImportFile(file,path=>window.require('fs').promises.readFile(path)):file;
    return importUiFile(content,{formats:supportedFormats,onProgress,run:this.getMd5WithBrowser,hash:calculateFileMD5,find:BookUtil.getBookByMd5,onImported:async hash=>{const book=await BookUtil.getBookByMd5(hash);if(book)await restoreSyncedBook(book.key);allowVaultBook(ConfigService,hash);}});
  };
  pickNativeFiles = (folder:boolean):Promise<File[]> => {
    const {ipcRenderer}=window.require('electron');
    return selectNativeImportFiles(folder,{choose:folder=>ipcRenderer.invoke(folder?'select-path':'select-book',...(folder?[]:['ping'])),fs:window.require('fs').promises,path:window.require('path'),formats:supportedFormats});
  };
  render() {return <ImportWorkspace native={isElectron} accept={supportedFormats.join(',')} onFile={this.importUiFile} onUrl={this.handleURLImport} onPickNative={this.pickNativeFiles} onAfterImport={async()=>{if(ConfigService.getReaderConfig('isDisableAutoSync')!=='yes'&&ConfigService.getItem('defaultSyncOption'))await this.props.cloudSyncFunc();}}/>;}
}
export default withRouter(ImportLocal as any);
