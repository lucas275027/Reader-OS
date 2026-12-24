import type { ComponentType } from "react";
import { connect } from "react-redux";
import {
  handleSetting,
  handleSpeechDialog,
  handleFetchPlugins,
} from "../../../store/actions";
import { stateType } from "../../../store";
import SpeechDialog from "./component";
import { withTranslation } from "react-i18next";
import type { SpeechDialogProps } from "./interface";

const mapStateToProps = (state: stateType) => {
  return {
    isSpeechOpen: state.reader.isSpeechOpen,
    plugins: state.manager.plugins,
    isAuthed: state.manager.isAuthed,
    currentBook: state.book.currentBook,
    isSettingLocked: state.reader.isSettingLocked,
  };
};
const actionCreator = {
  handleSetting,
  handleSpeechDialog,
  handleFetchPlugins,
};
type SpeechDialogOwnProps = Pick<
  SpeechDialogProps,
  "embedded" | "onRequestClose"
>;

const ConnectedSpeechDialog = connect(
  mapStateToProps,
  actionCreator
)(withTranslation()(SpeechDialog as any) as any) as unknown as ComponentType<
  SpeechDialogOwnProps
>;

export default ConnectedSpeechDialog;
