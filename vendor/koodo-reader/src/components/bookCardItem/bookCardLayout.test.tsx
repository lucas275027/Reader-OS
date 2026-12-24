import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import BookCardItem from "./component";
declare const test: any, expect: any, jest: any;
jest.mock("../../utils/common", () => ({ getFileNameWithoutExtension: (_: string, name: string) => name }));
jest.mock("../../assets/lib/kookit-extra-browser.min", () => ({ ConfigService: { getReaderConfig: () => "" } }));
jest.mock("../bookItem/useBookItem", () => ({ useBookItem: () => ({ getPercentage: () => "0", isFavoriteBook: () => false, isTopBook: () => false, isCoverExist: false, isBookOffline: true }) }));
jest.mock("../dialogs/readerBookActionMenu/component", () => ({ __esModule: true, default: ({children}: any) => children }));
test("production card owns separate title author and metadata regions", () => {
  const el = document.createElement("div");
  el.innerHTML = renderToStaticMarkup(<MemoryRouter><BookCardItem {...({book: {key: "a", name: "长书名 bilingual title", author: "作者", format: "EPUB"}} as any)} /></MemoryRouter>);
  expect(el.querySelector(".ros-book-card-copy")?.textContent).toContain("作者");
  expect(el.querySelector(".ros-book-card-footer")?.textContent).toContain("0%");
  expect(el.querySelector(".ros-book-card-copy .reading-progress-icon")).toBeNull();
  expect(el.querySelector(".ros-book-card-footer [aria-label^='更多操作']")).not.toBeNull();
});
