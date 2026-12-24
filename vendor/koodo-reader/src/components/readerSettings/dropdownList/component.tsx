import React from "react";
import { dropdownList, fullTranslationLangList } from "../../../constants/dropdownList";
import { FontChoices } from "../../../reader-ui/reader/FontChoices";
import { PreferenceSelect } from "../../../reader-ui/reader/PreferenceSelect";
import { Button, Message } from "../../../reader-ui/primitives/Controls";
import css from "../../../reader-ui/reader/AppearancePanel.module.css";
import { DropdownListProps, DropdownListState } from "./interface";
import { ConfigService, KookitConfig } from "../../../assets/lib/kookit-extra-browser.min";
import FontUtil from "../../../utils/file/fontUtil";
import toast from "react-hot-toast";
declare var window: any;
class DropdownList extends React.Component<DropdownListProps, DropdownListState> {
  private mounted = false;
  private fontRequest = 0;
  constructor(props: DropdownListProps) {
    super(props);
    this.state = {
      currentFontFamilyValue: ConfigService.getReaderConfig("fontFamily") || "Built-in font",
      currentSubFontFamilyValue: ConfigService.getReaderConfig("subFontFamily") || "Built-in font",
      currentLineHeightValue: ConfigService.getReaderConfig("lineHeight") || "",
      currentTextAlignValue: ConfigService.getReaderConfig("textAlign") || "",
      chineseConversionValue: ConfigService.getReaderConfig("convertChinese") || "",
      currentAnimationValue: ConfigService.getReaderConfig("animation") || "none",
      currentBookLayoutValue: ConfigService.getReaderConfig("bookLayout") || "",
      currentCodeHighlighterValue: ConfigService.getReaderConfig("codeHighlight") || "",
      fullTranslationModeValue: ConfigService.getAllListConfig("fullTranslationBooks").includes(props.currentBook?.key) ? ConfigService.getReaderConfig("fullTranslationMode") || "" : "",
      fullTranslationTargetValue: ConfigService.getReaderConfig("fullTranslationTarget") || ConfigService.getReaderConfig("lang") || "zhCN",
      fontOptions: [],
      currentTextOrientationValue: ConfigService.getReaderConfig("textOrientation") || "",
      currentSelectActionValue: ConfigService.getReaderConfig("selectAction") || "",
      currentTxtParserValue: ConfigService.getObjectConfig(props.currentBook?.key, "bookRules", {})?.defaultTxtParser || "",
      txtParserOptions: []
    };
  }
  UNSAFE_componentWillReceiveProps(nextProps: DropdownListProps) {
    if (nextProps.currentBook?.key !== this.props.currentBook?.key) {
      this.setState({
        fullTranslationModeValue: ConfigService.getAllListConfig("fullTranslationBooks").includes(nextProps.currentBook?.key) ? ConfigService.getReaderConfig("fullTranslationMode") || "" : "",
        currentTxtParserValue: ConfigService.getObjectConfig(nextProps.currentBook?.key, "bookRules", {})?.defaultTxtParser || ""
      });
    }
  }
  componentDidMount() {
    this.mounted = true;
    const customParserLabels: string[] = ConfigService.getAllListConfig("txtParserList") || [];
    const customParserOptions = customParserLabels.map(label => ({
      label,
      value: label
    }));
    this.setState({
      txtParserOptions: [...KookitConfig.ContentRegxConfig, ...customParserOptions]
    });
    this.loadMergedFonts();
    window.addEventListener("font-list-changed", this.loadMergedFonts);
  }
  componentWillUnmount() {
    this.mounted = false;
    this.fontRequest++;
    window.removeEventListener("font-list-changed", this.loadMergedFonts);
  }
  loadMergedFonts = async () => {
    const request = ++this.fontRequest;
    try {
      const options = await FontUtil.getMergedFontOptions();
      if (!this.mounted || request !== this.fontRequest) return;
      this.setState({
        fontOptions: options,
        fontError: FontUtil.systemFontError || "",
        currentFontFamilyValue: ConfigService.getReaderConfig("fontFamily") || "Built-in font",
        currentSubFontFamilyValue: ConfigService.getReaderConfig("subFontFamily") || "Built-in font"
      });
    } catch (reason) {
      if (this.mounted && request === this.fontRequest) this.setState({
        fontError: reason instanceof Error ? reason.message : "字体列表读取失败"
      });
    }
  };
  handleManageFonts = () => {
    window.dispatchEvent(new CustomEvent('reader-open-resources',{detail:'fonts'}));
  };
  handleView(event: any, option: string) {
    const value = event.target.value;
    ConfigService.setReaderConfig(option, value);
    let arr = [value];
    switch (option) {
      case "fontFamily":
        this.setState({
          currentFontFamilyValue: arr[0]
        });
        if (arr[0] === "Built-in font") {
          ConfigService.setReaderConfig(option, "");
        }
        break;
      case "subFontFamily":
        this.setState({
          currentSubFontFamilyValue: arr[0]
        });
        if (arr[0] === "Built-in font") {
          ConfigService.setReaderConfig(option, "");
        }
        break;
      case "lineHeight":
        this.setState({
          currentLineHeightValue: arr[0]
        });
        break;
      case "textAlign":
        this.setState({
          currentTextAlignValue: arr[0]
        });
        break;
      case "convertChinese":
        this.setState({
          chineseConversionValue: arr[0]
        });
        break;
      case "animation":
        this.setState({
          currentAnimationValue: arr[0]
        });
        break;
      case "bookLayout":
        this.setState({
          currentBookLayoutValue: arr[0]
        });
        break;
      case "codeHighlight":
        this.setState({
          currentCodeHighlighterValue: arr[0]
        });
        break;
      case "fullTranslationMode":
        this.setState({
          fullTranslationModeValue: arr[0]
        });
        if (arr[0] === "no" || arr[0] === "") {
          ConfigService.deleteListConfig(this.props.currentBook.key, "fullTranslationBooks");
        } else {
          if (!this.props.isAuthed) {
            this.setState({
              fullTranslationModeValue: "no"
            });
            toast(this.props.t("Please upgrade to Pro to use this feature"));
            this.props.handleSetting(true);
            this.props.handleSettingMode("account");
            ConfigService.setReaderConfig("fullTranslationMode", "no");
            return;
          }
          ConfigService.setListConfig(this.props.currentBook.key, "fullTranslationBooks");
        }
        toast.success(this.props.t("Setup successful"));
        break;
      case "textOrientation":
        this.setState({
          currentTextOrientationValue: arr[0]
        });
        this.props.handleTextOrientation(arr[0]);
        if (arr[0] === "vertical") {
          this.props.handleHideBackground(true);
          ConfigService.setReaderConfig("isHideBackground", "yes");
        }
        break;
      case "selectAction":
        this.setState({
          currentSelectActionValue: arr[0]
        });
        toast.success(this.props.t("Setup successful"));
        return;
      case "txtParser":
        {
          this.setState({
            currentTxtParserValue: arr[0]
          });
          const rule = ConfigService.getObjectConfig(this.props.currentBook.key, "bookRules", {});
          ConfigService.setObjectConfig(this.props.currentBook.key, {
            ...rule,
            defaultTxtParser: arr[0]
          }, "bookRules");
          toast.success(this.props.t("Setup successful"));
          this.props.renderBookFunc();
          return;
        }
      default:
        break;
    }
    this.props.renderBookFunc();
  }
  render() {
    const isTxt = this.props.currentBook?.format?.toUpperCase() === "TXT",
      isPDF = this.props.currentBook?.format?.toUpperCase() === "PDF";
    const values = {
      lineHeight: this.state.currentLineHeightValue,
      textAlign: this.state.currentTextAlignValue,
      convertChinese: this.state.chineseConversionValue,
      animation: this.state.currentAnimationValue,
      bookLayout: this.state.currentBookLayoutValue,
      codeHighlight: this.state.currentCodeHighlighterValue,
      fullTranslationMode: this.state.fullTranslationModeValue,
      textOrientation: this.state.currentTextOrientationValue,
      fontFamily: this.state.currentFontFamilyValue,
      subFontFamily: this.state.currentSubFontFamilyValue,
      selectAction: this.state.currentSelectActionValue
    };
    const items = dropdownList.filter(item => !this.props.group || ["fontFamily", "bookLayout"].includes(item.value) === (this.props.group === "basic")).sort((a, b) => this.props.group === "basic" ? ["fontFamily", "bookLayout"].indexOf(a.value) - ["fontFamily", "bookLayout"].indexOf(b.value) : 0).filter(item => !isPDF || item.isPDF);
    return <div className={css.fields}>{this.state.fontError && <><Message error>{this.state.fontError}</Message><Button onClick={this.loadMergedFonts}>重新读取字体</Button></>}{items.map(item => <React.Fragment key={item.value}>{item.value === "fontFamily" ? <FontChoices value={values[item.value]} options={this.state.fontOptions.map(option=>({value:option.value,label:option.value === 'Built-in font' ? '系统字体' : option.label}))} onChange={value=>this.handleView({target:{value}},item.value)} onManage={this.handleManageFonts} onReadSystem={this.loadMergedFonts}/> : <PreferenceSelect label={this.props.t(item.title)} value={values[item.value] || ""} onChange={value => this.handleView({
          target: {
            value
          }
        }, item.value)} options={(item.value === "fontFamily" || item.value === "subFontFamily" ? this.state.fontOptions : item.option).map(option => ({
          value: option.value,
          label: item.value === "codeHighlight" ? option.value === "" ? this.props.t("Disable") : option.label : (item.value === "fontFamily" || item.value === "subFontFamily") && option.value !== "Built-in font" ? option.label : this.props.t(option.label)
        }))} /> }{item.value === "fullTranslationMode" && ["both", "target"].includes(this.state.fullTranslationModeValue) && <PreferenceSelect label={this.props.t("Target translation language")} value={fullTranslationLangList.find(option => option.code === this.state.fullTranslationTargetValue || KookitConfig.ConvertLangMap[option.code] === KookitConfig.ConvertLangMap[this.state.fullTranslationTargetValue])?.code || this.state.fullTranslationTargetValue} options={fullTranslationLangList.map(option => ({
          value: option.code,
          label: this.props.t(option.label)
        }))} onChange={value => {
          ConfigService.setReaderConfig("fullTranslationTarget", value);
          this.setState({
            fullTranslationTargetValue: value
          });
          this.props.renderBookFunc();
        }} />}</React.Fragment>)}{isTxt && this.props.group !== "basic" && <><PreferenceSelect label={this.props.t("TXT parser")} value={this.state.currentTxtParserValue} options={this.state.txtParserOptions.map(option => ({
          value: option.value,
          label: this.props.t(option.label)
        }))} onChange={value => this.handleView({
          target: {
            value
          }
        }, "txtParser")} /><Button onClick={() => {
          window.dispatchEvent(new CustomEvent('reader-open-resources',{detail:'text'}));
        }}>{this.props.t("Add new parser")}</Button></>}</div>;
  }
}
export default DropdownList;
