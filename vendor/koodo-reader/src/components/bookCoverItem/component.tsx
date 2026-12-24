import { readingProgress } from "../../pages/manager/bookshelfV42/recentReadingModel";
import React from "react";
import "./bookCoverItem.css";
import { BookCoverProps } from "./interface";
import ReaderBookActionMenu from "../dialogs/readerBookActionMenu/component";
import { withRouter } from "react-router-dom";
import EmptyCover from "../emptyCover";
import { Trans } from "react-i18next";
import toast from "react-hot-toast";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { useBookItem } from "../bookItem/useBookItem";
import { getFileNameWithoutExtension } from "../../utils/common";

const BookCoverItem: React.FC<BookCoverProps> = (props) => {
  const {
    direction,
    setDirection,
    isHover,
    setIsHover,
    cover,
    isCoverExist,
    setIsCoverExist,
    isBookOffline,
    handleJump,
    handleSelectIconClick,
    handleBookDragStart,
    getPercentage,
    isFavoriteBook,
    isTopBook,
    setIsFavorite,
  } = useBookItem(props);

  const percentage = getPercentage();

  var htmlString = props.book.description;
  var div = document.createElement("div");
  div.innerHTML = htmlString;
  var textContent = div.textContent || div.innerText;

  return (
    <>
      <div
        className="book-list-cover-item"
        draggable
        onDragStart={handleBookDragStart}
      >
        <div className="book-cover-item-header">
          <div className="reading-progress-icon">
            <div style={{ position: "relative", left: "4px" }}>
              {readingProgress(percentage) === null ? "进度未知" : `${readingProgress(percentage)}%`}
            </div>
          </div>
          <ReaderBookActionMenu book={props.book}>
            <span
              className="icon-more book-more-action"
              role="button"
              tabIndex={0}
              aria-label={`更多操作：${props.book.name}`}
            />
          </ReaderBookActionMenu>
          {(isFavoriteBook() || isTopBook()) && (
            <span className="book-cover-status-actions">
              {isFavoriteBook() && (
                <span className="icon-heart book-heart-action"></span>
              )}
              {isTopBook() && (
                <span className="icon-pin book-top-action"></span>
              )}
            </span>
          )}
        </div>

        <div
          className="book-cover-item-cover"
          role="button"
          tabIndex={0}
          aria-label={`打开 ${props.book.name}`}
          onClick={(event) => {
            handleJump(event);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleJump();
            }
          }}
          onMouseEnter={() => {
            setIsHover(true);
          }}
          onMouseLeave={() => {
            setIsHover(false);
          }}
          style={
            ConfigService.getReaderConfig("isDisableCrop") === "yes"
              ? {
                  height: "195px",
                  alignItems: "flex-start",
                  background: "rgba(255, 255,255, 0)",
                  boxShadow: "0px 0px 5px rgba(0, 0, 0, 0)",
                }
              : {
                  height: "170px",
                  alignItems: "center",
                  overflow: "hidden",
                }
          }
        >
          {!isCoverExist ||
          (props.book.format === "PDF" &&
            ConfigService.getReaderConfig("isDisablePDFCover") === "yes") ? (
            <div
              className="book-item-image"
              style={{ width: "120px", height: "170px" }}
            >
              <EmptyCover
                {...{
                  format: props.book.format,
                  title:
                    ConfigService.getReaderConfig("isUseOriginalName") === "yes"
                      ? getFileNameWithoutExtension(
                          props.book.path,
                          props.book.name
                        )
                      : props.book.name,
                  scale: 1.14,
                }}
              />
            </div>
          ) : (
            <img
              src={cover}
              onError={() => setIsCoverExist(false)}
              alt=""
              draggable={false}
              style={
                direction === "horizontal" ||
                ConfigService.getReaderConfig("isDisableCrop") === "yes"
                  ? { width: "100%" }
                  : { height: "100%" }
              }
              className="book-item-image"
              onLoad={(res: any) => {
                if (
                  res.target.naturalHeight / res.target.naturalWidth >
                  170 / 120
                ) {
                  setDirection("horizontal");
                } else {
                  setDirection("vertical");
                }
              }}
            />
          )}
          {props.isSelectBook || isHover ? (
            <button type="button" className="icon-message book-selected-icon" aria-label={`选择：${props.book.name}`} aria-pressed={props.isSelected} onKeyDown={event => event.stopPropagation()} onMouseEnter={() => setIsHover(true)} onClick={handleSelectIconClick} />
          ) : null}
        </div>

        <p className="book-cover-item-title">
          {!isBookOffline && (
            <span
              className="icon-cloud book-download-action"
              style={{ fontWeight: "bold" }}
            ></span>
          )}
          {ConfigService.getReaderConfig("isUseOriginalName") === "yes"
            ? getFileNameWithoutExtension(props.book.path, props.book.name)
            : props.book.name}
        </p>
        <p className="book-cover-item-author">
          <Trans>Author</Trans>:&nbsp;
          <Trans>{props.book.author || "Unknown author"}</Trans>
        </p>
        <p className="book-cover-item-author">
          <Trans>Publisher</Trans>:&nbsp;
          <Trans>{props.book.publisher}</Trans>
        </p>
        <div className="book-cover-item-desc">
          <Trans>Description</Trans>:&nbsp;
          <div className="book-cover-item-desc-detail">
            {props.book.description ? textContent : <Trans>Empty</Trans>}
          </div>
        </div>
      </div>
    </>
  );
};

export default withRouter(BookCoverItem as any);
