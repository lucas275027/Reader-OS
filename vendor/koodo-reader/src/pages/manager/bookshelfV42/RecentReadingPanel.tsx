import React, { useEffect, useState } from "react";
import { connect } from "react-redux";
import type Book from "../../../models/Book";
import type { stateType } from "../../../store";
import { handleReadingBook } from "../../../store/actions";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import DatabaseService from "../../../utils/storage/databaseService";
import CoverUtil from "../../../utils/file/coverUtil";
import BookUtil from "../../../utils/file/bookUtil";
import RecentReadingOverview, { RecentReadingItem } from "./RecentReadingOverview";
import { readingProgress, selectRecentKeys } from "./recentReadingModel";

function RecentReadingPanel({ books, isSearch, handleReadingBook }: { books: Book[]; isSearch: boolean; handleReadingBook: (book: Book) => void }) {
  const [items, setItems] = useState<RecentReadingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") setRevision(value => value + 1); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];
    setLoading(true);
    setError("");
    const keys = selectRecentKeys(ConfigService.getAllListConfig("recentBooks") || [], (books || []).map(book => book.key));
    Promise.allSettled(keys.map(async key => {
      const book: Book | null = await DatabaseService.getRecord(key, "books");
      if (!book) return null;
      const location = ConfigService.getObjectConfig(key, "recordLocation", {});
      let cover = "";
      try { cover = await CoverUtil.getCover(book) || ""; } catch { /* Metadata and the existing open-book path remain usable without a cover. */ }
      if (cover.startsWith("blob:") && cover !== book.cover) objectUrls.push(cover);
      return { book, cover, progress: readingProgress(location?.percentage), chapter: typeof location?.chapterTitle === "string" ? location.chapterTitle : "" };
    })).then(result => {
      if (result.some(item => item.status === "rejected")) throw new Error("Reading metadata unavailable");
      if (!cancelled) setItems(result.map(item => item.status === "fulfilled" ? item.value : null).filter((item): item is RecentReadingItem => item !== null));
    }).catch(() => { if (!cancelled) setError("暂时无法读取阅读记录，请重试。"); }).finally(() => {
      if (!cancelled) setLoading(false);
      else objectUrls.forEach(url => URL.revokeObjectURL(url));
    });
    return () => { cancelled = true; objectUrls.forEach(url => URL.revokeObjectURL(url)); objectUrls.length = 0; };
  }, [books, revision]);
  if (isSearch) return null;
  return <RecentReadingOverview items={items} loading={loading} error={error} onRetry={() => setRevision(value => value + 1)} onOpen={book => {
    handleReadingBook(book);
    BookUtil.redirectBook(book);
  }} />;
}

export default connect((state: stateType) => ({ books: state.manager.books, isSearch: state.manager.isSearch }), { handleReadingBook })(RecentReadingPanel);
