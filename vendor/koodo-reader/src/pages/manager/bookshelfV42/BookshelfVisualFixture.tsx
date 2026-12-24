import React from "react";
import "../manager.css";
import ReaderOsSidebar from "../ReaderOsSidebar";
import LibraryHeader from "../libraryV3/LibraryHeader";
import { createLibraryV3ViewModel } from "../libraryV3/libraryPresentationAdapter";
import RecentReadingOverview, { RecentReadingItem } from "./RecentReadingOverview";
import type Book from "../../../models/Book";

const noop = () => undefined;
const names = ["深度工作", "思考，快与慢", "金字塔原理", "原则", "系统之美", "设计心理学", "事实", "第五项修炼"];
const tones = ["#243a52", "#d9d6cd", "#ccb58f", "#494d51", "#7d9990", "#caa696", "#8099af", "#a5a481"];
function cover(name: string, index: number) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="130" height="184"><rect width="130" height="184" rx="4" fill="${tones[index % tones.length]}"/><path d="M10 0v184" stroke="#ffffff" opacity=".25"/><text x="65" y="68" text-anchor="middle" fill="white" font-family="sans-serif" font-size="14">${name}</text><text x="65" y="146" text-anchor="middle" fill="white" opacity=".6" font-family="sans-serif" font-size="9">READING LIBRARY</text></svg>`)}`;
}

export default function BookshelfVisualFixture() {
  const query = new URLSearchParams(window.location.search);
  const theme = query.get("theme") === "dark" ? "dark" : "light";
  const count = Math.max(0, Math.min(8, Number(query.get("count") ?? 8)));
  const books: RecentReadingItem[] = names.slice(0, count).map((name, index) => ({ book: { key: `fixture-${index}`, name, author: ["卡尔·纽波特", "丹尼尔·卡尼曼", "芭芭拉·明托", "瑞·达利欧"][index % 4] } as Book, cover: cover(name, index), progress: [42, 68, 32, 15][index % 4], chapter: "第六章 · 阅读与思考" }));
  const viewModel = createLibraryV3ViewModel({ shelfTitle: "全部图书", bookCount: count, actions: { onOpenLibrary: noop, onOpenKnowledgeCenter: noop, onSelectShelf: noop, onOpenTrash: noop, onOpenSettings: noop, onRefreshBooks: noop } });
  return <div className={`manager reader-center-library-shell reader-os-app ros-library-shell is-bookshelf-v42 ${theme === "dark" ? "is-dark" : "is-light"}`} data-reader-ui-theme={theme} style={{ height: "100vh" }}>
    <ReaderOsSidebar isLibraryActive isKnowledgeCenter={false} onOpenLibrary={noop} onOpenKnowledgeCenter={noop} onOpenSettings={noop} />
    <LibraryHeader viewModel={viewModel} />
    <div className="ros-bookshelf-tools"><div className="header"><div className="header-search-container"><input aria-label="搜索书名、作者" placeholder="搜索书名、作者" style={{ width: "100%", height: "100%", padding: "0 12px", boxSizing: "border-box" }} /></div><div className="setting-icon-parrent"><button type="button" className="setting-icon-container" aria-label="排序"><span className="icon-sort-desc" aria-hidden="true" /></button></div><button className="import-from-local ros-button" type="button">导入图书</button></div>
    <div className="reader-center-library-topbar ros-library-utility-toolbar"><button className="reader-center-library-shelf-trigger ros-button" type="button" aria-label="书架筛选"><span className="icon-folder" aria-hidden="true" /></button><button className="reader-center-library-more-trigger ros-button" type="button" aria-label="更多">···</button></div></div>
    <div className="ros-bookshelf-stage"><RecentReadingOverview items={books.slice(0, 4)} onOpen={noop} />
      <div className="book-list-header"><div className="book-manage-title"><h2 className="ros-bookshelf-library-title" style={{ margin: 0 }}>全部图书</h2></div><div className="book-list-header-right"><span className="book-list-total-page">{count} 本</span><button className="ros-button" type="button">全部状态</button><button className="ros-button" type="button">最近阅读</button></div></div>
      <div className="book-list-container-parent"><div className="book-list-container"><ul className="book-list-item-box">
        {books.map(item => <li className="book-list-item reader-book-card-v3" key={item.book.key} style={{ listStyle: "none", minWidth: 0 }}><img className="reader-book-cover-v3" src={item.cover} alt="" style={{ width: "100%", height: 190, objectFit: "contain" }} /><p className="reader-book-title-v3">{item.book.name}</p><p className="reader-book-author-v3">{item.book.author}</p></li>)}
      </ul></div></div>
    </div>
  </div>;
}
