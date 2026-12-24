export {};
jest.mock('./readerStateSync',()=>({captureAnnotation:jest.fn()}));
const {
  postAnnotationDelete,
  postAnnotationUpsert,
  postExistingBookAnnotations,
  toReaderCenterAnnotation,
} = require("./readerCenterAnnotationBridge");

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

const note = {
  key: "1787492178000",
  bookKey: "book-1",
  date: { year: 2026, month: 8, day: 23 },
  chapter: "第一章",
  chapterIndex: 0,
  text: "真实划线",
  notes: "关联 [[项目]]",
  percentage: "12",
  color: "yellow",
  tag: ["待读"],
  cfi: "{}",
  range: "{}",
};
const book = {
  key: "book-1",
  name: "真实书名",
  author: "梁宁",
  publisher: "人民邮电出版社",
  description: "一本讨论真实需求的书。",
  format: "EPUB",
};

describe("Reader Center annotation bridge", () => {
  it("maps an upstream note to the bounded host protocol", () => {
    expect(toReaderCenterAnnotation(note, book, 1787558400000)).toEqual(
      expect.objectContaining({
        id: "1787492178000",
        bookKey: "book-1",
        bookTitle: "真实书名",
        bookAuthor: "梁宁",
        bookPublisher: "人民邮电出版社",
        bookDescription: "一本讨论真实需求的书。",
        bookFormat: "EPUB",
        quote: "真实划线",
        note: "关联 [[项目]]",
        tags: ["待读"],
        createdAt: 1787492178000,
        updatedAt: 1787558400000,
      })
    );
  });

  it("keeps the original highlight time when the annotation is synced again", () => {
    const first = toReaderCenterAnnotation(note, book, 1787558400000);
    const second = toReaderCenterAnnotation(note, book, 1787562000000);

    expect(first.createdAt).toBe(1787492178000);
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.updatedAt).toBe(1787562000000);
  });

  it("uses the stored calendar date when an old note key is not a timestamp", () => {
    const mapped = toReaderCenterAnnotation(
      { ...note, key: "legacy-note" },
      book,
      1787558400000,
    );

    expect(new Date(mapped.createdAt)).toEqual(new Date(2026, 7, 23));
  });

  it("posts upserts and deletions only to the embedding host", () => {
    const postMessage = jest.fn();
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: { postMessage },
    });

    postAnnotationUpsert(note, book);
    postAnnotationDelete(note, book);

    expect(postMessage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ type: "reader-center:annotation-upsert" }),
      "*"
    );
    expect(postMessage).toHaveBeenNthCalledWith(
      2,
      {
        type: "reader-center:annotation-delete",
        id: "1787492178000",
        bookKey: "book-1",
        bookTitle: "真实书名",
      },
      "*"
    );
  });

  it("migrates existing text annotations for the opened book", () => {
    const postMessage = jest.fn();
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: { postMessage },
    });

    postExistingBookAnnotations(
      [
        note,
        { ...note, key: "other", bookKey: "other-book" },
        { ...note, key: "drawing", color: "annotation" },
      ],
      book
    );

    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage.mock.calls[0][0].annotation.id).toBe("1787492178000");
  });
});
