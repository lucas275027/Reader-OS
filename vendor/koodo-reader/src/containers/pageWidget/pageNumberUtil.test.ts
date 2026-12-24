import { getBookPageLabels, getPageLabels } from "./pageNumberUtil";

declare const describe: any;
declare const it: any;
declare const expect: any;

describe("Reader page labels", () => {
  it("hides the synthetic right page on the final EPUB spread", () => {
    expect(
      getPageLabels({ currentPage: 1, totalPage: 2 }, false, true),
    ).toEqual({ prevPage: 1, nextPage: 0 });
  });

  it("keeps both labels for a real double-page spread", () => {
    expect(
      getPageLabels({ currentPage: 1, totalPage: 4 }, false, true),
    ).toEqual({ prevPage: 1, nextPage: 2 });
  });

  it("does not hide the right page when no synthetic tail exists", () => {
    expect(
      getPageLabels({ currentPage: 1, totalPage: 2 }, false, false),
    ).toEqual({ prevPage: 1, nextPage: 2 });
  });

  it("prefers an EPUB printed page label over generated column numbers", () => {
    expect(
      getPageLabels({ currentPage: 1, totalPage: 2 }, false, false, "385"),
    ).toEqual({ prevPage: 385, nextPage: 0 });
  });

  it("shows continuous physical pages from the book-wide map", () => {
    expect(
      getBookPageLabels({ currentPage: 12, totalPage: 20 }, false),
    ).toEqual({ prevPage: 12, nextPage: 13 });
    expect(
      getBookPageLabels({ currentPage: 20, totalPage: 20 }, false),
    ).toEqual({ prevPage: 20, nextPage: 0 });
  });
  it("uses one logical page sequence for single and double presentation", () => {
    const page = { currentPage: 14, totalPage: 120 };
    expect(getBookPageLabels(page, true)).toEqual({ prevPage: 14, nextPage: 0 });
    expect(getBookPageLabels(page, false)).toEqual({ prevPage: 14, nextPage: 15 });
  });

});
