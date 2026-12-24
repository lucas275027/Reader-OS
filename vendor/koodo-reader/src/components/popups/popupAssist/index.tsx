import type { ComponentType } from "react";
import { connect } from "react-redux";
import {
  handleOpenMenu,
  handleMenuMode,
  handleFetchPlugins,
  handleSetting,
  handleSettingMode,
  handleQuoteText,
} from "../../../store/actions";
import { stateType } from "../../../store";
import { withTranslation } from "react-i18next";
import PopupTrans from "./component";
import type { PopupAssistProps } from "./interface";
const mapStateToProps = (state: stateType) => {
  return {
    currentBook: state.book.currentBook,
    originalText: state.reader.originalText,
    quoteText: state.reader.quoteText,
    plugins: state.manager.plugins,
    isAuthed: state.manager.isAuthed,
  };
};
const actionCreator = {
  handleOpenMenu,
  handleMenuMode,
  handleFetchPlugins,
  handleSetting,
  handleSettingMode,
  handleQuoteText,
};
type PopupAssistOwnProps = Pick<PopupAssistProps, "embedded" | "chapter">;

const ConnectedPopupAssist = connect(
  mapStateToProps,
  actionCreator
)(withTranslation()(PopupTrans as any) as any) as unknown as ComponentType<
  PopupAssistOwnProps
>;

export default ConnectedPopupAssist;
