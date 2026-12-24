import type {ReactNode} from "react";
import BookModel from "../../../models/Book";
import HtmlBookModel from "../../../models/HtmlBook";

export interface NavigationPanelProps {
  embedded?: boolean;
  pane?: 'contents' | 'notes';
  ask?: ReactNode;
  requestedTab?: string;
  searchRequest?: {keyword:string;run:boolean;id:number}|null;
  onTabChange?: (tab:string)=>void;
  handleJumpPosition: (position:any)=>void;
  currentBook: BookModel;
  htmlBook: HtmlBookModel;

  totalDuration: number;
  backgroundColor: string;
  isNavLocked: boolean;
  handleFetchBookmarks: () => void;
  handleSearch: (isSearch: boolean) => void;
  handleNavLock: (isNavLocked: boolean) => void;
  t: (title: string) => string;
  renderBookFunc: () => void;
}

export interface NavigationPanelState {
  currentTab: string;
  chapters: any;
  searchState: string;
  searchList: any;
  cover: string;
  isCoverExist: boolean;
  activeSearchKey: string | null;
  collapsedChapters: Set<number>;
}
