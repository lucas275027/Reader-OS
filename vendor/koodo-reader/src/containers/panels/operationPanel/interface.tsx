import BookModel from "../../../models/Book";
import HtmlBookModel from "../../../models/HtmlBook";
import BookmarkModel from "../../../models/Bookmark";
import { RouteComponentProps } from "react-router";

export interface OperationPanelProps extends RouteComponentProps<any> {
  variant?: "bookmark" | "fullscreen" | "stats";
  disabled?: boolean;
  compact?: boolean;
  bookmarks?: BookmarkModel[];
  currentBook: BookModel;

  htmlBook: HtmlBookModel;
  rendition: any;
  currentDuration: number;
  readerMode: string;
  handleBookmarks: (bookmarks: BookmarkModel[]) => void;
  handleReadingState: (isReading: boolean) => void;
  handleFetchBookmarks: () => void;
  handleSearch: (isSearch: boolean) => void;
  handleOpenMenu: (isOpenMenu: boolean) => void;
  handleShowBookmark: (isShowBookmark: boolean) => void;
  handleReadingBook: (currentBook: BookModel | object) => void;
  t: (title: string) => string;
  handleHtmlBook: (htmlBook: HtmlBookModel | null) => void;
}

export interface OperationPanelState {
  error?: string;
  isBusy?: boolean;
  isBookmark: boolean;
  time: number;
  currentPercentage: number;
  timeLeft: number;
  isFullscreen: boolean;
}
