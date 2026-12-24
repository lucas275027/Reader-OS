import {ReadingPreferences} from '../../../reader-ui/reader/ReadingPreferences';
import {ReadingResources} from '../../../reader-ui/reader/ReadingResources';
import css from "../../../reader-ui/reader/AppearancePanel.module.css";
import React from "react";
import { AppearancePanel } from "../../../reader-ui/reader/AppearancePanel";
import SliderList from "../../../components/readerSettings/sliderList";
import DropdownList from "../../../components/readerSettings/dropdownList";
import ModeControl from "../../../components/readerSettings/modeControl";
import SettingSwitch from "../../../components/readerSettings/settingSwitch";
import { SettingPanelProps, SettingPanelState } from "./interface";
import { ConfigService, KookitConfig } from "../../../assets/lib/kookit-extra-browser.min";
import { sliderConfigs } from "../../../constants/dropdownList";
class SettingPanel extends React.Component<SettingPanelProps, SettingPanelState> {
  constructor(props: SettingPanelProps) {
    super(props);
    this.state = {
      isSettingLocked: ConfigService.getReaderConfig("isSettingLocked") === "yes" ? true : false,
      isShowMenu: false,
      themeRevision: 0
    };
  }
  handleLock = () => {
    this.props.handleSettingLock(!this.props.isSettingLocked);
    ConfigService.setReaderConfig("isSettingLocked", !this.props.isSettingLocked ? "yes" : "no");
    setTimeout(() => {
      this.props.renderBookFunc();
    }, 300);
  };
  handleClearAllStyle = async () => {
    if (ConfigService.getAllListConfig("seperateStyleBooks").includes(this.props.currentBook.key)) {
      ConfigService.deleteObjectConfig(this.props.currentBook.key, "seperateStyleConfig");
    } else {
      const readerConfig = JSON.parse(localStorage.getItem("readerConfig") || "{}");
      KookitConfig.StyleKeys.forEach(key => delete readerConfig[key]);
      localStorage.setItem("readerConfig", JSON.stringify(readerConfig));
    }
    await this.props.renderBookFunc();
    this.setState(({
      themeRevision
    }) => ({
      themeRevision: themeRevision + 1
    }));
  };
  render() {
    const isFixedPDF = this.props.currentBook.format === "PDF" && !ConfigService.getAllListConfig("convertPDFBooks").includes(this.props.currentBook.key);
    const sliders = sliderConfigs.filter(item => !isFixedPDF || item.isPDF);
    const revision = this.state.themeRevision;
    return <AppearancePanel preferences={<><ReadingPreferences onApply={this.props.renderBookFunc}/><ReadingResources/></>} reading={<><ModeControl key={`mode-${revision}`} compact /></>} typography={<>{sliders.filter(item => ["fontSize", "scale"].includes(item.mode)).map(item => <SliderList key={`${revision}-${item.mode}`} item={item} compact />)}<DropdownList key={`basic-${revision}`} group="basic" />{isFixedPDF && <p>{this.props.t("PDF uses its original typography")}</p>}</>} advanced={<>{sliders.filter(item => !["fontSize", "scale"].includes(item.mode)).map(item => <SliderList key={`${revision}-${item.mode}`} item={item} />)}<details className={css.advancedOptions}><summary>高级设置</summary><div><DropdownList key={`advanced-${revision}`} group="advanced" /><SettingSwitch key={`switches-${revision}`} />{this.props.advancedControls}</div></details></>} onReset={this.handleClearAllStyle} />;
  }
}
export default SettingPanel;
