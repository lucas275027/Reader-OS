import { readingProgress } from "../../pages/manager/bookshelfV42/recentReadingModel";
import React from "react";
import "./bookListItem.css";
import { BookItemProps } from "./interface";
import { Trans } from "react-i18next";
import { withRouter } from "react-router-dom";
import EmptyCover from "../emptyCover";
import ReaderBookActionMenu from "../dialogs/readerBookActionMenu/component";
import toast from "react-hot-toast";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { useBookItem } from "../bookItem/useBookItem";
import { getFileNameWithoutExtension } from "../../utils/common";

const BookListItem: React.FC<BookItemProps> = (props) => {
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

  return (
    <>
      <div
        className="book-list-item-container"
        draggable
        onDragStart={handleBookDragStart}
      >
        {!isCoverExist ||
        (props.book.format === "PDF" &&
          ConfigService.getReaderConfig("isDisablePDFCover") === "yes") ? (
          <div
            className="book-item-list-cover"
            role="button"
            tabIndex={0}
            aria-label={`打开 ${props.book.name}`}
            onClick={() => {
              handleJump();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleJump();
              }
            }}
            style={{ height: "65px" }}
            onMouseEnter={() => {
              setIsHover(true);
            }}
            onMouseLeave={() => {
              setIsHover(false);
            }}
          >
            <div className="book-item-image" style={{ height: "65px" }}>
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
                  scale: 0.43,
                }}
              />
            </div>
          </div>
        ) : (
          <div
            className="book-item-list-cover"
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
          >
            <img
              src={cover}
              onError={() => setIsCoverExist(false)}
              alt=""
              draggable={false}
              className="book-item-image"
              style={{ width: "100%" }}
              onLoad={(res: any) => {
                if (
                  res.target.naturalHeight / res.target.naturalWidth >
                  74 / 47
                ) {
                  setDirection("horizontal");
                } else {
                  setDirection("vertical");
                }
              }}
            />
          </div>
        )}
        {props.isSelectBook || isHover ? (
          <button type="button"
            aria-label={`选择：${props.book.name}`}
            aria-pressed={props.isSelected}
            className="icon-message book-selected-icon"
            onMouseEnter={() => {
              setIsHover(true);
            }}
            onClick={(event) => {
              handleSelectIconClick(event);
            }}
            style={
              props.isSelected
                ? { left: "18px", bottom: "5px", opacity: 1 }
                : { left: "18px", bottom: "5px", color: "#eee" }
            }
          ></button>
        ) : null}
        <div
          className="book-item-list-title"
          onClick={(event) => {
            handleJump(event);
          }}
        >
          <div className="book-item-list-subtitle">
            <div className="book-item-list-subtitle-text">
              {!isBookOffline && (
                <span className="icon-cloud book-download-action"></span>
              )}
              {(isFavoriteBook() || isTopBook()) && (
                <span className="book-item-list-status">
                  {isFavoriteBook() && (
                    <span className="icon-heart book-item-list-favorite"></span>
                  )}
                  {isTopBook() && (
                    <span className="icon-pin book-item-list-top"></span>
                  )}
                </span>
              )}
              {ConfigService.getReaderConfig("isUseOriginalName") === "yes"
                ? getFileNameWithoutExtension(props.book.path, props.book.name)
                : props.book.name}
            </div>
          </div>

          <p className="book-item-list-percentage">
            {readingProgress(percentage) === null ? "进度未知" : `${readingProgress(percentage)}%`}
          </p>
          <div className="book-item-list-author">
            <Trans>{props.book.author || "Unknown author"}</Trans>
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
      </div>
    </>
  );
};

export default withRouter(BookListItem as any);
