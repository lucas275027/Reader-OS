import ImportLocal from "./component";
import Book from "../../models/Book";
import BookUtil from "../../utils/file/bookUtil";
import DatabaseService from "../../utils/storage/databaseService";
import { BookHelper } from "../../assets/lib/kookit.min";
import { calculateFileMD5 } from "../../utils/common";
import toast from "react-hot-toast";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { MISSING_BOOKS_KEY } from "../../utils/reader/vaultInventory";

declare global {
  const jest: any;
}
declare const describe: any;
declare const it: any;
declare const expect: any;
declare const beforeEach: any;

jest.mock("react-router-dom", () => ({
  withRouter: (component: any) => component,
}));
jest.mock("../../assets/lib/kookit.min", () => ({
  BookHelper: { getRendition: jest.fn(), generateBook: jest.fn() },
}));
jest.mock("../../assets/lib/kookit-extra-browser.min", () => ({
  CommonTool: { getMimeType: () => "application/epub+zip" },
  ConfigService: {
    getReaderConfig: () => "",
    getItem: () => "",
    setItem: jest.fn(),
    setListConfig: jest.fn(),
  },
}));
jest.mock("../../utils/common", () => ({
  supportedFormats: [".epub"],
  calculateFileMD5: jest.fn(),
  getTextRules: () => [],
}));
jest.mock("../../utils/file/bookUtil", () => ({
  __esModule: true,
  default: { getBookByMd5: jest.fn(), addBook: jest.fn() },
}));
jest.mock("../../utils/file/coverUtil", () => ({
  __esModule: true,
  default: { addCover: jest.fn() },
}));
jest.mock("../../utils/storage/databaseService", () => ({
  __esModule: true,
  default: { saveRecord: jest.fn(), getAllRecords: jest.fn(), deleteRecord: jest.fn() },
}));
jest.mock("react-hot-toast", () => ({
  __esModule: true,
  default: { error: jest.fn(), loading: jest.fn(), success: jest.fn() },
}));

const book = new Book(
  "existing",
  "Example",
  "Author",
  "",
  "hash",
  "",
  "EPUB",
  "",
  3,
  0,
  "",
  ""
);
const makeFile = (automatic: boolean) => {
  const file = new File([new Uint8Array([1, 2, 3])], "example.epub");
  if (automatic)
    Object.defineProperty(file, "readerCenterImportSource", {
      value: "vault-sync",
    });
  return file;
};
const makeImporter = (inTrash = false) =>
  new (ImportLocal as any)({
    books: inTrash ? [] : [book],
    deletedBooks: inTrash ? [book] : [],
    t: (value: string) => value,
    handleFetchBooks: jest.fn(),
    handleReadingBook: jest.fn(),
    history: { push: jest.fn() },
  });

describe("vault synchronization duplicate handling", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (calculateFileMD5 as any).mockResolvedValue("hash");
    (BookUtil.getBookByMd5 as any).mockResolvedValue(book);
    (DatabaseService.saveRecord as any).mockResolvedValue(undefined);
    (BookHelper.generateBook as any).mockResolvedValue(book);
  });

  it.each([false, true])(
    "silently skips repeated vault scans without changing books (trash=%s)",
    async (inTrash: boolean) => {
      const importer = makeImporter(inTrash);
      await importer.getMd5WithBrowser(makeFile(true));
      await importer.getMd5WithBrowser(makeFile(true));
      expect(BookUtil.getBookByMd5).toHaveBeenCalledWith("hash");
      expect(toast.error).not.toHaveBeenCalled();
      expect(BookUtil.addBook).not.toHaveBeenCalled();
      expect(DatabaseService.saveRecord).not.toHaveBeenCalled();
    }
  );

  it.each([
    [false, "Duplicate book"],
    [true, "Duplicate book in trash bin"],
  ])(
    "still warns on a manual duplicate after an automatic scan (trash=%s)",
    async (inTrash: boolean, message: string) => {
      const importer = makeImporter(inTrash);
      await importer.getMd5WithBrowser(makeFile(true));
      (toast.error as any).mockClear();
      await importer.getMd5WithBrowser(makeFile(false));
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith(message);
      expect(DatabaseService.saveRecord).not.toHaveBeenCalled();
    }
  );

  it("imports a new vault book instead of skipping every automatic file", async () => {
    (BookUtil.getBookByMd5 as any).mockResolvedValue(null);
    const importer = makeImporter();
    await importer.getMd5WithBrowser(makeFile(true));
    expect(BookUtil.addBook).toHaveBeenCalledWith(
      "existing",
      "epub",
      expect.any(ArrayBuffer)
    );
    expect(DatabaseService.saveRecord).toHaveBeenCalledWith(book, "books");
    expect(importer.props.handleFetchBooks).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(importer.props.history.push).not.toHaveBeenCalled();
    expect(importer.props.handleReadingBook).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("does not silence actual import failures during a vault scan", async () => {
    (calculateFileMD5 as any).mockResolvedValue("");
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        makeImporter().getMd5WithBrowser(makeFile(true))
      ).rejects.toThrow("Import failed: example.epub");
    } finally {
      log.mockRestore();
    }
  });

  it("rejects failed storage writes and allows the next automatic import to retry", async () => {
    (BookUtil.getBookByMd5 as any).mockResolvedValue(null);
    (DatabaseService.saveRecord as any).mockRejectedValueOnce(
      new Error("disk full")
    );
    const importer = makeImporter();
    await expect(importer.getMd5WithBrowser(makeFile(true))).rejects.toThrow(
      "disk full"
    );
    await importer.getMd5WithBrowser(makeFile(true));
    expect(DatabaseService.saveRecord).toHaveBeenCalledTimes(2);
    expect(importer.props.history.push).not.toHaveBeenCalled();
  });

  it("only publishes missing records after a matching complete inventory transaction", async () => {
    const original = window.parent;
    const parent = { postMessage: jest.fn() };
    Object.defineProperty(window, "parent", {
      value: parent,
      configurable: true,
    });
    try {
      const importer = makeImporter();
      importer.vaultMounted = true;
      (DatabaseService.getAllRecords as any).mockResolvedValue([
        { ...book, md5: "5289df737df57326fcdd22597afb1fac" },
      ]);
      const send = async (action: string, entries: any[]) => {
        importer.handleVaultMessage({
          source: parent,
          origin: "https://host.test",
          data: {
            type: "reader-center:vault-sync",
            requestId: action,
            action,
            entries,
          },
        });
        await importer.vaultQueue;
      };
      await send("commit", []);
      expect(ConfigService.setItem).not.toHaveBeenCalled();
      await send("plan", []);
      await send("commit", []);
      expect(ConfigService.setItem).toHaveBeenCalledWith(
        MISSING_BOOKS_KEY,
        JSON.stringify([book.key])
      );
      expect(DatabaseService.saveRecord).not.toHaveBeenCalled();
      expect(parent.postMessage).toHaveBeenLastCalledWith(
        { type: "reader-center:vault-reply", requestId: "commit", result: {} },
        "https://host.test"
      );
    } finally {
      Object.defineProperty(window, "parent", {
        value: original,
        configurable: true,
      });
    }
  });
});

it('applies received metadata to the existing MD5 record and acknowledges after persistence',async()=>{
 const original=window.parent,parent={postMessage:jest.fn()};Object.defineProperty(window,'parent',{value:parent,configurable:true});
 const local:any={...book,md5:'a'.repeat(32),name:'Old',cover:'',path:'C:/book.epub'};
 (DatabaseService as any).updateRecord=jest.fn(async()=>{});(DatabaseService.getAllRecords as any).mockResolvedValue([local]);
 try{
  const importer:any=makeImporter();importer.vaultMounted=true;
  const fields={name:'Mac title',author:'Author',publisher:'Pub',description:'Mac description',cover:'data:image/png;base64,YQ=='};
  importer.handleVaultMessage({source:parent,origin:'app://obsidian.md',data:{type:'reader-center:vault-sync',requestId:'metadata-1',action:'metadata',metadata:{md5:local.md5,heads:[{schema:1,md5:local.md5,revision:'b'.repeat(64),parents:[],updatedAt:1,fields}]}}});
  await importer.vaultQueue;
  expect((DatabaseService as any).updateRecord).toHaveBeenCalledWith(expect.objectContaining({...fields,key:local.key,path:'C:/book.epub'}),'books');
  expect(parent.postMessage).toHaveBeenLastCalledWith({type:'reader-center:vault-reply',requestId:'metadata-1',result:{}},'app://obsidian.md');
 }finally{Object.defineProperty(window,'parent',{value:original,configurable:true});}
});

it('rejects a stuck metadata parser, releases the import queue and never writes its late result', async () => {
  jest.clearAllMocks();
  (calculateFileMD5 as any).mockResolvedValue('hash');
  (DatabaseService.saveRecord as any).mockResolvedValue(undefined);
  jest.useFakeTimers();
  const OriginalReader = window.FileReader;
  (window as any).FileReader = class {
    onload: any;
    readAsArrayBuffer() { Promise.resolve().then(() => this.onload?.({target:{result:new ArrayBuffer(3)}})); }
  };
  (BookUtil.getBookByMd5 as any).mockResolvedValue(null);
  const importer = makeImporter();
  let late: (book: Book) => void = () => {};
  let started: () => void = () => {};
  const parsing = new Promise<void>(resolve => { started = resolve; });
  (BookHelper.generateBook as any).mockImplementationOnce(() => { started(); return new Promise(resolve => { late = resolve; }); });
  const file = makeFile(true);
  const result = importer.getMd5WithBrowser(file);
  const rejected = expect(result).rejects.toThrow('解析书籍资料超时');
  try {
    await parsing;
    jest.advanceTimersByTime(90001);
    await rejected;
    late(book);
    await Promise.resolve();
    expect(BookUtil.addBook).not.toHaveBeenCalled();
    (BookHelper.generateBook as any).mockResolvedValue(book);
    const retry = importer.getMd5WithBrowser(makeFile(true));
    await retry;
    expect(DatabaseService.saveRecord).toHaveBeenCalledWith(book, 'books');
  } finally { (window as any).FileReader = OriginalReader; jest.useRealTimers(); }
}, 3000);

describe('optional import pre-cache', () => {
  let config: any;
  beforeEach(() => {
    jest.clearAllMocks();
    config = jest.spyOn(ConfigService, 'getReaderConfig').mockImplementation((key: string) => key === 'isPrecacheBook' ? 'yes' : '');
    (calculateFileMD5 as any).mockResolvedValue('hash');
    (BookUtil.getBookByMd5 as any).mockResolvedValue(null);
    (BookHelper.generateBook as any).mockResolvedValue(book);
    (DatabaseService.saveRecord as any).mockResolvedValue(undefined);
  });
  it('imports the 32 MB book without starting a full-book pre-cache', async () => {
    const preCache = jest.fn().mockRejectedValue(Error('large pre-cache must not run'));
    (BookHelper.getRendition as any).mockReturnValue({preCache});
    const file = makeFile(true);
    Object.defineProperty(file, 'size', {value: 33403760});
    try {
      await makeImporter().getMd5WithBrowser(file);
      expect(preCache).not.toHaveBeenCalled();
      expect(DatabaseService.saveRecord).toHaveBeenCalledWith(book, 'books');
    } finally { config.mockRestore(); }
  });
  it('persists the book first and keeps it imported when optional cache generation fails', async () => {
    const preCache = jest.fn(async () => {
      expect(DatabaseService.saveRecord).toHaveBeenCalledWith(book, 'books');
      throw Error('cache failed');
    });
    (BookHelper.getRendition as any).mockReturnValue({preCache});
    try {
      await makeImporter().getMd5WithBrowser(makeFile(true));
      expect(preCache).toHaveBeenCalledTimes(1);
      expect(BookUtil.addBook).toHaveBeenCalledTimes(1);
    } finally { config.mockRestore(); }
  });
  it('does not persist an error sentinel as a cache file', async () => {
    (BookHelper.getRendition as any).mockReturnValue({preCache: async () => 'err'});
    try {
      await makeImporter().getMd5WithBrowser(makeFile(true));
      expect(BookUtil.addBook).toHaveBeenCalledTimes(1);
      expect(BookUtil.addBook).toHaveBeenCalledWith(book.key, 'epub', expect.any(ArrayBuffer));
    } finally { config.mockRestore(); }
  });
});

it('ignores a late automatic import of a deleted hash and never acknowledges it as a failed import',async()=>{
 const hash='a'.repeat(32),config=jest.spyOn(ConfigService,'getItem').mockImplementation((key:string)=>key==='readerCenterExcludedBookHashes'?JSON.stringify([hash]):'');
 (calculateFileMD5 as any).mockResolvedValue(hash);(BookUtil.getBookByMd5 as any).mockResolvedValue(null);
 const importer=makeImporter();(DatabaseService.saveRecord as any).mockClear();
 try{await importer.getMd5WithBrowser(makeFile(true));expect(DatabaseService.saveRecord).not.toHaveBeenCalled();}finally{config.mockRestore();}
});
it('does not publish an automatic import if deletion happens while its record is being saved',async()=>{
 const hash='b'.repeat(32);let excluded=false;
 const config=jest.spyOn(ConfigService,'getItem').mockImplementation((key:string)=>key==='readerCenterExcludedBookHashes'&&excluded?JSON.stringify([hash]):'');
 const importer=makeImporter();(DatabaseService.deleteRecord as any).mockClear();
 (DatabaseService.saveRecord as any).mockImplementationOnce(async()=>{excluded=true;});
 try{await importer.handleAddBook({...book,key:'late-import',md5:hash},new ArrayBuffer(3),true);expect(DatabaseService.deleteRecord).toHaveBeenCalledWith('late-import','books');}finally{config.mockRestore();}
});
