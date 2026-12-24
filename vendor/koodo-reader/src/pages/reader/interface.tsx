import BookModel from "../../models/Book";
import HtmlBookModel from "../../models/HtmlBook";
import type { ReaderCenterPlaybackUiState } from "../../utils/reader/readerCenterPlaybackBridge";
export interface ReaderProps {
  currentBook: BookModel;
  currentChapter: string;
  percentage: number;
  t: (title: string) => string;
  htmlBook: HtmlBookModel;
  isNavLocked: boolean;
  isSettingLocked: boolean;
  isConvertOpen: boolean;
  isPdfCropOpen: boolean;
  isSpeechOpen: boolean;
  isAnnotationOpen: boolean;
  isOpenPopupOptionDialog: boolean;
  isOpenMenu: boolean;
  menuMode: string;
  isSearch: boolean;
  isAuthed: boolean;
  isSettingOpen: boolean;
  backgroundColor: string;
  readerMode: string;
  scale: string;
  handleFetchNotes: () => void;
  handleReaderMode: (readerMode: string) => void;
  handleConvertDialog: (isConvertOpen: boolean) => void;
  handlePdfCropDialog: (isPdfCropOpen: boolean) => void;
  handleSpeechDialog: (isSpeechOpen: boolean) => void;
  handleSetting: (isSettingOpen: boolean) => void;
  handleAnnotationDialog: (isAnnotationOpen: boolean) => void;
  handleMenuMode: (menuMode: string) => void;
  handleOriginalText: (originalText: string) => void;
  handleFetchBooks: () => void;
  handleBackgroundColor: (backgroundColor: string) => void;
  handleOpenMenu: (isOpen: boolean) => void;
  handleFetchBookmarks: () => void;
  handleFetchPercentage: (currentBook: BookModel) => void;
  handleReadingBook: (book: BookModel) => void;
  handleScale: (scale: string) => void;
  renderBookFunc: () => void;
  handleFetchAuthed: () => void;
  handleFetchUserInfo: () => Promise<any>;
}

export interface ReaderState {
  readerNavigationTab: string;
  contentsDocked: boolean;
  contentsDockTab: string;
  readerSearchRequest: {keyword:string;run:boolean;id:number}|null;
  isReadingMenuOpen: boolean;
  activeReadingMenuItem:
    | "contents"
    | "ai"
    | "notes"
    | "speech"
    | "appearance"
    | "more"
    | null;
  isOpenRightPanel: boolean;
  isOpenTopPanel: boolean;
  isOpenBottomPanel: boolean;
  isOpenLeftPanel: boolean;
  isProgressExpanded: boolean;
  isTouch: boolean;
  isPreventTrigger: boolean;
  hoverPanel: string;
  scale: string;
  isShowScale: boolean;
  isNearEdge: boolean;
  totalDuration: number;
  currentDuration: number;
  readerShellMetrics: {
    inlineMargin: number;
    topMargin: number;
    bottomMargin: number;
    toolbarRight: number;
    pageInlineInset: number;
    pageTopInset: number;
    pageBottomInset: number;
  };
  readerCenterPlaybackState: ReaderCenterPlaybackUiState;
}
