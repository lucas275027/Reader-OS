import BookModel from "../../../models/Book";
import HtmlBook from "../../../models/HtmlBook";
import NoteModel from "../../../models/Note";
import PluginModel from "../../../models/Plugin";
import { HighlightValue } from "../../../utils/common";
export interface PopupNoteProps {
  currentBook: BookModel;
  isReading?: boolean;

  highlight: HighlightValue;
  noteKey: string;

  chapterDocIndex: number;
  chapter: string;
  htmlBook: HtmlBook;
  plugins: PluginModel[];
  handleNoteKey: (key: string) => void;
  handleHighlight: (value: HighlightValue) => void;
  handleOpenMenu: (isOpenMenu: boolean) => void;
  handleShowPopupNote: (isShowPopupNote: boolean) => void;
  handleMenuMode: (menu: string) => void;
  handleFetchNotes: () => void;
  handleExistingHighlightClick: (event: Event) => void;
  t: (title: string) => string;
}
export interface PopupNoteState {
  tag: string[];
  text: string;
  note: NoteModel | null;
  suggestedTags: string[];
  suggestionMessage: string;
  isSuggestingTags: boolean;
}
