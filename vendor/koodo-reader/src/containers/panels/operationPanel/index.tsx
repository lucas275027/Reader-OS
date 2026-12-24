import { connect } from "react-redux";
import {
  handleBookmarks,
  handleFetchBookmarks,
  handleOpenMenu,
  handleShowBookmark,
  handleSearch,
  handleReadingState,
  handleHtmlBook,
  handleReadingBook,
} from "../../../store/actions";
import { stateType } from "../../../store";
import { withTranslation } from "react-i18next";
import OperationPanel from "./component";
import { OperationPanelProps } from "./interface";

const mapStateToProps = (state: stateType) => {
  return {
    currentBook: state.book.currentBook,
    readerMode: state.reader.readerMode,
    htmlBook: state.reader.htmlBook,
    bookmarks: state.reader.bookmarks,
  };
};
const actionCreator = {
  handleBookmarks,
  handleReadingState,
  handleFetchBookmarks,
  handleOpenMenu,
  handleShowBookmark,
  handleSearch,
  handleHtmlBook,
  handleReadingBook,
};
export default connect<ReturnType<typeof mapStateToProps>, typeof actionCreator,
  Pick<OperationPanelProps, "variant" | "disabled" | "compact"> & { currentDuration?: number }, stateType>(
  mapStateToProps,
  actionCreator
)(withTranslation()(OperationPanel as any) as any);
