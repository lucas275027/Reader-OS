import React from "react";
import "./bookCardItem.css";
import { BookCardProps } from "./interface";
import ReaderBookActionMenu from "../dialogs/readerBookActionMenu/component";
import { withRouter } from "react-router-dom";
import EmptyCover from "../emptyCover";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { useBookItem } from "../bookItem/useBookItem";
import { getFileNameWithoutExtension } from "../../utils/common";
import { readingProgress } from "../../pages/manager/bookshelfV42/recentReadingModel";

const BookCardItem: React.FC<BookCardProps> = (props) => {
  const item = useBookItem(props);
  const progress = readingProgress(item.getPercentage());
  const title = ConfigService.getReaderConfig("isUseOriginalName") === "yes"
    ? getFileNameWithoutExtension(props.book.path, props.book.name) : props.book.name;
  const showCover = item.isCoverExist && !(props.book.format === "PDF" && ConfigService.getReaderConfig("isDisablePDFCover") === "yes");
  return <article className={`book-list-item ros-book-card${props.isSelectBook ? " is-selecting" : ""}${props.isSelected ? " is-selected" : ""}`} draggable onDragStart={item.handleBookDragStart}>
    <button type="button" className="ros-book-cover" aria-label={`打开 ${props.book.name}`} onClick={item.handleJump}>
      {showCover ? <img src={item.cover} alt="" draggable={false} onError={() => item.setIsCoverExist(false)} />
        : <EmptyCover format={props.book.format} title={title} viewMode="card" scale={1} />}
    </button>
    <div className="ros-book-card-copy">
      <h3 title={title}>{title}</h3>
      <p title={props.book.author || "未知作者"}>{props.book.author || "未知作者"}</p>
    </div>
    <footer className="ros-book-card-footer">
      <span className="ros-book-progress">{progress === null ? "进度未知" : `${progress}%`}</span>
      <div className="ros-book-card-actions">
        {item.isFavoriteBook() && <span className="icon-heart" aria-label="已收藏" />}
        {item.isTopBook() && <span className="icon-pin" aria-label="已置顶" />}
        <ReaderBookActionMenu book={props.book}><button type="button" className="ros-book-more" aria-label={`更多操作：${props.book.name}`}><span className="icon-more" aria-hidden="true" /></button></ReaderBookActionMenu>
      </div>
    </footer>
    <button type="button" className="ros-book-select" aria-label={`选择：${props.book.name}`} aria-pressed={props.isSelected} onClick={item.handleSelectIconClick}> {props.isSelected ? "✓" : "○"} </button>
  </article>;
};
export default withRouter(BookCardItem as any);
