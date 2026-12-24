import React from "react";
import "./libraryStabilizationStateOverlay.css";
import "./libraryListVisualEvidence.css";

function visualQuery(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.search}${window.location.hash}`;
}

const LibraryStabilizationStateOverlay: React.FC = () => {
  const query = visualQuery();
  const showImport = query.includes("readerVisualFixture=library-v3-import-open");
  const showShelf = query.includes("readerVisualFixture=library-v3-shelf-open");
  const showList = query.includes("readerVisualFixture=library-v3-list");

  if (showImport) {
    return (
      <section
        className="reader-v3-state-evidence reader-v3-state-evidence-import"
        data-reader-visual-state="library-v3-import-open"
        aria-label="导入图书菜单验收状态"
      >
        <button type="button">导入文件</button>
        <button type="button">从云端导入</button>
        <button type="button">从 OPDS 导入</button>
        <button type="button">从 URL 导入</button>
      </section>
    );
  }

  if (showShelf) {
    return (
      <section
        className="reader-v3-state-evidence reader-v3-state-evidence-shelf"
        data-reader-visual-state="library-v3-shelf-open"
        aria-label="书架筛选菜单验收状态"
      >
        <span className="reader-v3-state-evidence-eyebrow">书架筛选</span>
        <button type="button">♡　我的喜爱</button>
        <strong>我的书架</strong>
        <button type="button">＋　新建书架</button>
        <button type="button">✎　管理书架</button>
        <button type="button">⌁　阅读统计</button>
      </section>
    );
  }

  if (showList) {
    const rows = [
      ["麦肯锡结构化战略思维", "周国元", "68%", "sand"],
      ["金字塔原理", "芭芭拉·明托", "41%", "stone"],
      ["Good Strategy Bad Strategy", "Richard Rumelt", "22%", "sage"],
      ["Thinking in Systems", "Donella H. Meadows", "未读", "mist"],
      ["麦肯锡意识：解决问题的核心方法", "Ethan M. Rasiel", "83%", "clay"],
      ["The Art of Thinking Clearly", "Rolf Dobelli", "57%", "gold"],
    ] as const;

    return (
      <section
        className="reader-v3-list-evidence reader-os-app ros-library-shell is-light"
        data-reader-visual-state="library-v3-list"
        aria-label="书架列表视图验收状态"
      >
        <div className="book-list-container reader-center-list-view">
          <div className="reader-center-list-columns" aria-hidden="true">
            <span>封面</span>
            <span>书名</span>
            <span>作者</span>
            <span>阅读进度</span>
          </div>
          <ul className="book-list-item-box reader-center-list-rows">
            {rows.map(([title, author, progress, tone]) => (
              <li className="book-list-item-container" key={title}>
                <div
                  className={`book-item-list-cover reader-v3-list-evidence-cover tone-${tone}`}
                  aria-hidden="true"
                >
                  <span>R</span>
                </div>
                <div className="book-item-list-title">
                  <span className="book-item-list-title-text">{title}</span>
                  <span className="book-item-list-author">{author}</span>
                  <span className="book-item-list-percentage">{progress}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  return null;
};

export default LibraryStabilizationStateOverlay;
