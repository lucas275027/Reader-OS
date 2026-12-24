import { connect } from "react-redux";
import { stateType } from "../../../store";
import { handleShowBookmark, handleJumpPosition,handleFetchNotes,handleFetchBookmarks } from "../../../store/actions";
import NavList from "./component";
const mapStateToProps = (state: stateType) => {
  return {
    currentBook: state.book.currentBook,
    htmlBook: state.reader.htmlBook,
    highlights: state.reader.highlights,
    bookmarks: state.reader.bookmarks,
    notes: state.reader.notes,
    noteSortCode: state.manager.noteSortCode,
  };
};
const actionCreator = { handleShowBookmark, handleJumpPosition,handleFetchNotes,handleFetchBookmarks };
export default connect(
  mapStateToProps,
  actionCreator
)(NavList);
