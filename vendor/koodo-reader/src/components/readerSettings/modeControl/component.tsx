import React from "react";
import { PreferenceSelect } from "../../../reader-ui/reader/PreferenceSelect";
import { ModeControlProps, ModeControlState } from "./interface";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
class ModeControl extends React.Component<ModeControlProps, ModeControlState> {
  constructor(props: ModeControlProps) {
    super(props);
    this.state = {};
  }
  handleChangeMode = async (mode: string) => {
    if (this.props.currentBook.format === "PDF" && !ConfigService.getAllListConfig("convertPDFBooks").includes(this.props.currentBook.key) || this.props.currentBook.format.startsWith("CB")) {
      ConfigService.setReaderConfig("pdfReaderMode", mode);
    } else {
      ConfigService.setReaderConfig(this.props.currentBook.format === "EPUB" ? "readerDocumentMode" : "readerMode", mode);
    }
    this.props.handleReaderMode(mode);
    await this.props.renderBookFunc();
  };
  render() {
    return <PreferenceSelect label="阅读方式" value={this.props.readerMode} onChange={this.handleChangeMode} options={[{
      value: "single",
      label: "单页"
    }, {
      value: "double",
      label: "双页"
    }, {
      value: "scroll",
      label: "连续滚动"
    }]} />;
  }
}
export default ModeControl;
