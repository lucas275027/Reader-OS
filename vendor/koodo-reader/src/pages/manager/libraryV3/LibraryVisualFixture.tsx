import BookshelfVisualFixture from "../bookshelfV42/BookshelfVisualFixture";
import React from "react";
import ReaderOsSidebar from "../ReaderOsSidebar";
import LibraryPage from "./LibraryPage";
import LibraryToolbar from "./LibraryToolbar";
import LibraryBookGrid from "./LibraryBookGrid";
import { createLibraryV3ViewModel } from "./libraryPresentationAdapter";
import LibraryStabilizationStateOverlay from "./LibraryStabilizationStateOverlay";
import "../readerUiFoundationV4.css";
import "../readerUiLibraryV4.css";
import "../readerUiLegacyBoundaryV4.css";
import "../readerOsSidebar.css";
import "../readerUiHostileLegacyFixtureV4.css";
import "./libraryVisualFixture.css";

export const LIBRARY_V3_VISUAL_FIXTURE_QUERY =
  "readerVisualFixture=library-v3";
export const LIBRARY_V4_VISUAL_FIXTURE_QUERY =
  "readerVisualFixture=library-v4";
export const LIBRARY_V3_VISUAL_VIEWPORT = { width: 1600, height: 900 } as const;

type VisualFixtureState = "default" | "hover" | "selected" | "reading";

interface VisualFixtureBook {
  title: string;
  author: string;
  progress: number;
  state: VisualFixtureState;
  tone: string;
  kicker: string;
}

export const visualFixtureBooks: VisualFixtureBook[] = [
  ["麦肯锡结构化战略思维", "周国元", 68, "reading", "sand", "STRATEGY"],
  ["金字塔原理", "芭芭拉·明托", 41, "hover", "stone", "PYRAMID"],
  ["Good Strategy Bad Strategy", "Richard Rumelt", 22, "default", "sage", "STRATEGY"],
  ["Thinking in Systems", "Donella H. Meadows", 0, "default", "mist", "SYSTEMS"],
  ["麦肯锡意识：解决问题的核心方法", "Ethan M. Rasiel", 83, "selected", "clay", "MINDSET"],
  ["The Art of Thinking Clearly", "Rolf Dobelli", 57, "default", "gold", "THINKING"],
  ["事实：用数据思考，避免情绪化决策", "Hans Rosling", 100, "default", "blue", "FACTS"],
  ["Case in Point", "Marc P. Cosentino", 14, "default", "orange", "CASE"],
  ["原则", "Ray Dalio", 36, "default", "umber", "PRINCIPLES"],
  ["The Design of Everyday Things", "Don Norman", 64, "default", "gray", "DESIGN"],
  ["复杂问题解决：从定义到验证", "Lucas Reading Lab", 29, "default", "rose", "PROBLEM"],
  ["The Fifth Discipline", "Peter M. Senge", 48, "default", "green", "LEARNING"],
  ["高效能人士的七个习惯", "Stephen R. Covey", 72, "default", "wheat", "HABITS"],
  ["Measure What Matters", "John Doerr", 18, "default", "slate", "OKR"],
].map(([title, author, progress, state, tone, kicker]) => ({
  title: title as string,
  author: author as string,
  progress: progress as number,
  state: state as VisualFixtureState,
  tone: tone as string,
  kicker: kicker as string,
}));

export function shouldRenderLibraryV3VisualFixture(): boolean {
  if (typeof window === "undefined") return false;
  const location = `${window.location.search}${window.location.hash}`;
  return (
    location.includes(LIBRARY_V3_VISUAL_FIXTURE_QUERY) ||
    location.includes(LIBRARY_V4_VISUAL_FIXTURE_QUERY)
  );
}

const noop = () => undefined;

const visualViewModel = createLibraryV3ViewModel({
  shelfTitle: "全部图书",
  bookCount: visualFixtureBooks.length,
  actions: {
    onOpenLibrary: noop,
    onOpenKnowledgeCenter: noop,
    onSelectShelf: () => undefined,
    onOpenTrash: noop,
    onOpenSettings: noop,
    onRefreshBooks: noop,
  },
});

const LibraryVisualFixture: React.FC = () => window.location.search.includes("readerVisualFixture=library-v42") ? <BookshelfVisualFixture /> : (
  <div
    className="reader-v3-visual-fixture reader-os-app ros-library-shell is-hostile-legacy-style-fixture"
    data-reader-ui-theme="light"
    data-visual-viewport={`${LIBRARY_V3_VISUAL_VIEWPORT.width}x${LIBRARY_V3_VISUAL_VIEWPORT.height}`}
  >
    <ReaderOsSidebar
      isLibraryActive
      isKnowledgeCenter={false}
      onOpenLibrary={noop}
      onOpenKnowledgeCenter={noop}
      onOpenSettings={noop}
    />

    <LibraryPage
      viewModel={visualViewModel}
      headerControls={
        <div className="reader-v3-fixture-header-controls">
          <label className="reader-v3-fixture-search">
            <span aria-hidden="true">⌕</span>
            <input aria-label="搜索书名、作者" placeholder="搜索书名、作者" />
            <kbd>⌘ K</kbd>
          </label>
          <button className="reader-v3-fixture-import" type="button">
            ＋ 导入图书
          </button>
        </div>
      }
    />

    <LibraryToolbar viewModel={visualViewModel}>
      <div className="reader-v3-fixture-toolbar-left">
        <button type="button" className="is-active">全部图书</button>
        <button type="button">未读</button>
        <button type="button">阅读中</button>
        <button type="button">已读</button>
      </div>
      <div className="reader-v3-fixture-toolbar-right">
        <button type="button">最近阅读⌄</button>
        <button type="button" aria-label="网格视图">▦</button>
      </div>
    </LibraryToolbar>

    <LibraryBookGrid>
      {visualFixtureBooks.map((book) => (
        <article
          key={book.title}
          className={`reader-book-card-v3 reader-v3-fixture-card tone-${book.tone}${
            book.state === "selected" ? " is-selected" : ""
          }${book.state === "hover" ? " is-visual-hover" : ""}${
            book.state === "reading" ? " is-reading" : ""
          }`}
        >
          <div className="reader-book-cover-v3 reader-v3-fixture-cover">
            <span className="reader-v3-fixture-cover-kicker">{book.kicker}</span>
            <strong>{book.title}</strong>
            <span className="reader-v3-fixture-cover-mark">R</span>
          </div>
          <p className="reader-book-title-v3">{book.title}</p>
          <p className="reader-book-author-v3">{book.author}</p>
          <div className="reader-book-progress-v3">
            <span className="reader-v3-fixture-progress-track">
              <i style={{ width: `${book.progress}%` }} />
            </span>
            <span>{book.progress === 0 ? "New" : `${book.progress}%`}</span>
          </div>
        </article>
      ))}
    </LibraryBookGrid>
    <LibraryStabilizationStateOverlay />
  </div>
);

export default LibraryVisualFixture;
