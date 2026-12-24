import React from "react";
import { SpeechDialogProps, SpeechDialogState } from "./interface";
import "./speechDialog.css";
import TextToSpeech from "../../textToSpeech";

class SpeechDialog extends React.Component<
  SpeechDialogProps,
  SpeechDialogState
> {
  constructor(props: SpeechDialogProps) {
    super(props);
    this.state = {
      isShowExportAll: false,
      isPlayerExpanded: true,
    };
  }
  componentDidMount(): void {
    this.props.handleFetchPlugins();
  }
  requestClose = () => {
    if (this.props.onRequestClose) {
      this.props.onRequestClose();
      return;
    }
    this.props.handleSpeechDialog(false);
  };
  render() {
    return (
      <>
        <div
          className={
            this.props.embedded
              ? "sort-dialog-container reader-center-speech-dialog-embedded"
              : `sort-dialog-container ${
                  this.state.isPlayerExpanded
                    ? "reader-center-speech-dialog-expanded reader-center-speech-dialog-page-popover"
                    : "reader-center-speech-dialog-compact"
                }`
          }
          onMouseEnter={() => {
            this.props.handleSpeechDialog(true);
          }}
          style={
            this.props.embedded || this.state.isPlayerExpanded
              ? undefined
              : {
                  left: "50%",
                  top: "auto",
                  bottom: "28px",
                  width: "316px",
                  height: "58px",
                  overflow: "hidden",
                  right: "auto",
                  transform: "translateX(-50%)",
                }
          }
        >
          <div
            className="speech-dialog-header"
            style={{
              display:
                this.props.embedded || !this.state.isPlayerExpanded
                  ? "none"
                  : undefined,
            }}
          >
            <span className="speech-dialog-title"></span>
            <span
              className="icon-close speech-dialog-close"
              onClick={() => {
                this.requestClose();
              }}
            ></span>
          </div>
          {this.props.plugins && (
            <TextToSpeech
              isPlayerExpanded={this.state.isPlayerExpanded}
              handlePlayerExpanded={(isPlayerExpanded: boolean) => {
                if (!isPlayerExpanded) {
                  this.requestClose();
                  return;
                }
                this.setState({ isPlayerExpanded });
              }}
            />
          )}
        </div>
      </>
    );
  }
}

export default SpeechDialog;
