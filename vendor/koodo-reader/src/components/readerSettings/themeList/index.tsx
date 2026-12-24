import { connect } from "react-redux";
import { ThemeListProps } from "./interface";
import { withTranslation } from "react-i18next";
import ThemeList from "./component";
import { stateType } from "../../../store";
import { handleBackgroundColor } from "../../../store/actions";

const mapStateToProps = (state: stateType) => {
  return {
    renderBookFunc: state.book.renderBookFunc,
    currentBook: state.book.currentBook,
  };
};
const actionCreator = { handleBackgroundColor };
export default connect<ReturnType<typeof mapStateToProps>, typeof actionCreator, Pick<ThemeListProps, "section" | "revision" | "onThemeChange">, stateType>(
  mapStateToProps,
  actionCreator
)(withTranslation()(ThemeList as any) as any);
