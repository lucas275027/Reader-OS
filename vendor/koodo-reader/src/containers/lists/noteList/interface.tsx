import NoteModel from "../../../models/Note";
import BookModel from "../../../models/Book";
export interface NoteListProps {
  notes: NoteModel[];
  highlights: NoteModel[];
  books: BookModel[];
  isSearch: boolean;
  isCollapsed: boolean;
  searchResults: number[];
  tabMode: string;
  handleFetchNotes: () => void;
  noteSortCode?: { sort: number; order: number };
  handleNoteSortCode?: (value: { sort: number; order: number }) => void;
  handleShowPopupNote: (isOpen: boolean) => void;
  handleNoteKey: (key: string) => void;
  t: (title: string) => string;
}
export interface NoteListState {
  tag: string[];
  currentSelectedBook: string;
  bookNamesMap: {
    [key: string]: string;
  };
  cardList: NoteModel[];
  contextActionsTarget: HTMLElement | null;
}
