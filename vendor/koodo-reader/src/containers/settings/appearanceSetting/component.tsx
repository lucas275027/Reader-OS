import { SettingsSection } from "../../../reader-ui/settings/SettingsFields";
import { CoverMotionControl } from "../../../reader-ui/settings/CoverMotionControl";
import { AppAppearanceControl } from "../../../reader-ui/settings/AppAppearanceControl";
import { HighlightPreference } from "../../../reader-ui/settings/HighlightPreference";
import { Select } from "../../../reader-ui/primitives/Controls";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import React from "react";
import { SettingInfoProps, SettingInfoState } from "./interface";
import { ConfigService, HighlightUtil, KookitConfig } from "../../../assets/lib/kookit-extra-browser.min";
import FontUtil from "../../../utils/file/fontUtil";
import { applyCustomSystemFont } from "../../../utils/reader/launchUtil";
class AppearanceSetting extends React.Component<SettingInfoProps, SettingInfoState> {
  highlightUtil: any;
  constructor(props: SettingInfoProps) {
    super(props);
    this.highlightUtil = new HighlightUtil(ConfigService);
    const ttsHighlight = this.highlightUtil.getTtsHighlightValue();
    const searchHighlight = this.highlightUtil.getSearchHighlightValue();
    this.state = {
      fontListVersion: 0,
      fontOptions: ([] as {
        label: string;
        value: string;
      }[]),
      ttsHighlightStyleType: ttsHighlight.styleType,
      ttsHighlightColor: ttsHighlight.color,
      searchHighlightStyleType: searchHighlight.styleType,
      searchHighlightColor: searchHighlight.color
    };
  }
  componentDidMount(): void {
    this.loadFont();
    window.addEventListener("font-list-changed", this.loadFont);
  }
  componentWillUnmount(): void {
    window.removeEventListener("font-list-changed", this.loadFont);
  }
  loadFont = async () => {
    const options = await FontUtil.getMergedFontOptions();
    this.setState(prevState => ({
      fontOptions: options,
      fontListVersion: prevState.fontListVersion + 1
    }));
  };
  changeFont = async (font: string) => {
    ConfigService.setReaderConfig("systemFont", font === "Built-in font" ? "" : font);
    await applyCustomSystemFont();
    this.forceUpdate();
  };
  handleTtsStyleType = (styleType: string) => {
    const color = KookitConfig.HighlightPresetColors[styleType][0];
    this.setState({
      ttsHighlightStyleType: styleType,
      ttsHighlightColor: color
    });
    this.highlightUtil.saveTtsHighlightValue({
      styleType,
      color
    });
  };
  handleTtsPresetColor = (index: number) => {
    const styleType = this.state.ttsHighlightStyleType;
    const color = KookitConfig.HighlightPresetColors[styleType][index];
    this.setState({
      ttsHighlightColor: color
    });
    this.highlightUtil.saveTtsHighlightValue({
      styleType,
      color
    });
  };
  handleSearchStyleType = (styleType: string) => {
    const color = KookitConfig.HighlightPresetColors[styleType][0];
    this.setState({
      searchHighlightStyleType: styleType,
      searchHighlightColor: color
    });
    this.highlightUtil.saveSearchHighlightValue({
      styleType,
      color
    });
  };
  handleSearchPresetColor = (index: number) => {
    const styleType = this.state.searchHighlightStyleType;
    const color = KookitConfig.HighlightPresetColors[styleType][index];
    this.setState({
      searchHighlightColor: color
    });
    this.highlightUtil.saveSearchHighlightValue({
      styleType,
      color
    });
  };
  render() {
    const highlight = (kind: "tts" | "search") => {
      const tts = kind === "tts",
        style = tts ? this.state.ttsHighlightStyleType : this.state.searchHighlightStyleType,
        color = tts ? this.state.ttsHighlightColor : this.state.searchHighlightColor;
      return <HighlightPreference title={this.props.t(tts ? "TTS highlight style" : "Search highlight style")} value={style} color={color} colors={KookitConfig.HighlightPresetColors[style]} styles={KookitConfig.HighlightStyleTypes.map(item => ({
        value: item.value,
        label: this.props.t(item.label)
      }))} onStyle={tts ? this.handleTtsStyleType : this.handleSearchStyleType} onColor={tts ? this.handleTtsPresetColor : this.handleSearchPresetColor} preview={tts ? this.highlightUtil.buildTtsHighlightPreviewStyle(style, color) : this.highlightUtil.buildSearchHighlightPreviewStyle(style, color)} />;
    };
    return <><SettingsSection title="应用主题"><AppAppearanceControl /><p className={css.help}>仅控制 Reader OS；阅读纸张配色在阅读页单独设置。</p></SettingsSection><SettingsSection title="界面字体"><Select hideLabel label={this.props.t("System font")} value={ConfigService.getReaderConfig("systemFont") || "Built-in font"} onChange={this.changeFont} options={[{value:"Built-in font",label:"内置字体"},...this.state.fontOptions.filter(item=>item.value!=="Built-in font").map(item=>({value:item.value,label:item.label}))]}/></SettingsSection><SettingsSection title="交互效果"><CoverMotionControl /></SettingsSection><details className={css.optional}><summary>阅读高亮</summary><div>{highlight("tts")}{highlight("search")}</div></details></>;
  }
}
export default AppearanceSetting;
