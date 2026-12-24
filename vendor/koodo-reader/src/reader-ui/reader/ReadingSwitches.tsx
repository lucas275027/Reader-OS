import React from "react";
import { SettingSwitchProps, SettingSwitchState } from "../../components/readerSettings/settingSwitch/interface";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { readerSettingList } from "../../constants/settingList";
import { wordFrequencyList } from "../../constants/dropdownList";
import { detectLocalLanguage } from "../../utils/common";
import BookUtil from "../../utils/file/bookUtil";
import { subscribeRendition } from "../adapters/readerEngine";
import { saveSettings } from "../adapters/settingsCommands";
import { SettingsToggle } from "../settings/SettingsFields";
import { Button, Field, Message, Textarea } from "../primitives/Controls";
import { PreferenceSelect } from "./PreferenceSelect";
import css from "./AppearancePanel.module.css";
class ReadingSwitches extends React.Component<SettingSwitchProps, SettingSwitchState> {
  private mounted = false;
  private unsubscribe: () => void = () => {};
  private languageRequest = 0;
  constructor(props: SettingSwitchProps) {
    super(props);
    this.state = {
      isBold: ConfigService.getReaderConfig("isBold") === "yes",
      isIndent: ConfigService.getReaderConfig("isIndent") === "yes",
      isUnderline: ConfigService.getReaderConfig("isUnderline") === "yes",
      isShadow: ConfigService.getReaderConfig("isShadow") === "yes",
      isItalic: ConfigService.getReaderConfig("isItalic") === "yes",
      isInvert: ConfigService.getReaderConfig("isInvert") === "yes",
      isBionic: ConfigService.getReaderConfig("isBionic") === "yes",
      isHyphenation: ConfigService.getReaderConfig("isHyphenation") === "yes",
      isOrphanWidow: ConfigService.getReaderConfig("isOrphanWidow") === "yes",
      isKeepPDFBackground: ConfigService.getReaderConfig("isKeepPDFBackground") === "yes",
      isAllowScript: ConfigService.getReaderConfig("isAllowScript") === "yes",
      isStartFromEven: ConfigService.getReaderConfig("isStartFromEven") === "yes",
      isHideBackground: ConfigService.getReaderConfig("isHideBackground") === "yes",
      isHideFooter: ConfigService.getReaderConfig("isHideFooter") === "yes",
      isHideHeader: ConfigService.getReaderConfig("isHideHeader") === "yes",
      isShowPageBorder: ConfigService.getReaderConfig("isShowPageBorder") === "yes",
      isCustomBookCSS: ConfigService.getReaderConfig("isCustomBookCSS") === "yes",
      customBookCSS: ConfigService.getReaderConfig("customBookCSS") || "",
      isWordDefinition: ConfigService.getAllListConfig("wordDefinitionBooks").includes(props.currentBook?.key),
      isSeperateStyle: ConfigService.getAllListConfig("seperateStyleBooks").includes(props.currentBook?.key),
      wordDefinitionLang: "",
      currentChineseLevel: ConfigService.getReaderConfig("currentChineseLevel") || "HSK3",
      currentJapaneseLevel: ConfigService.getReaderConfig("currentJapaneseLevel") || "N3",
      currentEnglishLevel: ConfigService.getReaderConfig("currentEnglishLevel") || "四级"
    };
  }
  componentDidMount() {
    this.mounted = true;
    this.bindLanguage();
  }
  componentDidUpdate(previous: SettingSwitchProps) {
    if (previous.currentBook?.key !== this.props.currentBook?.key || previous.htmlBook?.rendition !== this.props.htmlBook?.rendition) {
      this.unsubscribe();
      this.languageRequest++;
      this.bindLanguage();
      this.setState({
        isWordDefinition: ConfigService.getAllListConfig("wordDefinitionBooks").includes(this.props.currentBook.key),
        isSeperateStyle: ConfigService.getAllListConfig("seperateStyleBooks").includes(this.props.currentBook.key)
      });
    }
  }
  componentWillUnmount() {
    this.mounted = false;
    this.languageRequest++;
    this.unsubscribe();
  }
  private bindLanguage() {
    const rendition = this.props.htmlBook?.rendition;
    if (!rendition) return;
    const detect = async () => {
      const request = ++this.languageRequest;
      try {
        const text = await rendition.audioText();
        if (this.mounted && request === this.languageRequest && rendition === this.props.htmlBook?.rendition) this.setState({
          wordDefinitionLang: text?.length ? detectLocalLanguage(text.slice(0, 500).join(" ")) : ""
        });
      } catch {/* The explicit enable action reports service errors; passive language detection does not change preferences. */}
    };
    this.unsubscribe = subscribeRendition(rendition, ["rendered"], () => {
      void detect();
    });
    void detect();
  }
  applyFlag = async (name: string, next: boolean) => {
    const value = next ? "yes" : "no";
    if (name === "isShowPageBorder") {
      saveSettings(ConfigService, {
        isShowPageBorder: value,
        ...(next ? {
          isHideBackground: "yes"
        } : {})
      });
      this.setState({
        isShowPageBorder: next,
        isHideBackground: next ? true : this.state.isHideBackground
      });
      if (next) this.props.handleHideBackground(true);
      this.props.handleShowBorder(next);
      return;
    }
    ConfigService.setReaderConfig(name, value);
    this.setState(({
      [name]: next
    } as any));
    const dispatch = {
      isHideHeader: this.props.handleHideHeader,
      isHideFooter: this.props.handleHideFooter,
      isHideBackground: this.props.handleHideBackground
    };
    if (name in dispatch) {
      dispatch[name](next);
      return;
    }
    if (name === "isAllowScript") {
      BookUtil.reloadBooks(this.props.currentBook);
      return;
    }
    await this.props.renderBookFunc();
  };
  private applyListFlag = async (name: "isSeperateStyle" | "isWordDefinition", next: boolean) => {
    const book = this.props.currentBook;
    let lang = "";
    if (name === "isWordDefinition" && next) {
      if (!this.props.isAuthed) throw new Error(this.props.t("Please upgrade to Pro to use this feature"));
      const text = await this.props.htmlBook?.rendition.audioText();
      lang = text?.length ? detectLocalLanguage(text.slice(0, 500).join(" ")) : "";
      if (book.key !== this.props.currentBook.key) throw new Error("当前图书已切换，请重新操作");
      if (lang === "ko") throw new Error(this.props.t("Unsupported language for word definition, currently only Chinese, Japanese and English are supported"));
    }
    const key = name === "isSeperateStyle" ? "seperateStyleBooks" : "wordDefinitionBooks";
    if (next) ConfigService.setListConfig(book.key, key);else ConfigService.deleteListConfig(book.key, key);
    this.setState(({
      [name]: next,
      ...(name === "isWordDefinition" ? {
        wordDefinitionLang: lang
      } : {})
    } as any));
    if (name === "isSeperateStyle") this.props.handleBackgroundColor(ConfigService.getReaderConfig("backgroundColor") || "");
    await this.props.renderBookFunc();
  };
  render() {
    const isPDF = this.props.currentBook.format === "PDF" && !ConfigService.getAllListConfig("convertPDFBooks").includes(this.props.currentBook.key);
    const langKey = this.state.wordDefinitionLang === "zh" ? "currentChineseLevel" : this.state.wordDefinitionLang === "ja" ? "currentJapaneseLevel" : this.state.wordDefinitionLang === "en" ? "currentEnglishLevel" : "";
    const level = wordFrequencyList.find(item => item.value === langKey);
    return <div className={css.fields}>
   <SettingsToggle label={this.props.t("Custom book style (CSS)")} checked={this.state.isCustomBookCSS} onChange={async next => {
        ConfigService.setReaderConfig("isCustomBookCSS", next ? "yes" : "no");
        this.setState({
          isCustomBookCSS: next
        });
        if (this.state.customBookCSS) await this.props.renderBookFunc();
      }} />
   {this.state.isCustomBookCSS && <form className={css.fields} onSubmit={async event => {
        event.preventDefault();
        try {
          ConfigService.setReaderConfig("customBookCSS", this.state.customBookCSS);
          await this.props.renderBookFunc();
          if (this.mounted) this.setState({
            cssError: ""
          });
        } catch (reason) {
          if (this.mounted) this.setState({
            cssError: reason instanceof Error ? reason.message : "样式保存失败"
          });
        }
      }}><Field label={this.props.t("Custom book style (CSS)")}><Textarea value={this.state.customBookCSS} onChange={event => this.setState({
            customBookCSS: event.target.value
          })} /></Field><Button type="submit">应用正文样式</Button>{this.state.cssError && <Message error>{this.state.cssError}</Message>}</form>}
   <SettingsToggle label={this.props.t("Enable seperate style for this book")} checked={this.state.isSeperateStyle} onChange={next => this.applyListFlag("isSeperateStyle", next)} />
   <SettingsToggle label={this.props.t("Enable word definitions")} description={this.props.t("Add definition next to the English, Chinese, Japanese words")} checked={this.state.isWordDefinition} onChange={next => this.applyListFlag("isWordDefinition", next)} />
   {this.state.isWordDefinition && level && <PreferenceSelect label={this.props.t(level.title)} value={this.state[langKey]} options={level.option.map(option => ({
        value: option.value,
        label: this.props.t(option.label)
      }))} onChange={async value => {
        ConfigService.setReaderConfig(langKey, value);
        this.setState(({
          [langKey]: value
        } as any));
        await this.props.renderBookFunc();
      }} />}
   {readerSettingList.filter(item => !isPDF || item.isPDF).map(item => <SettingsToggle key={item.propName} label={this.props.t(item.title)} checked={this.state[item.propName]} onChange={next => this.applyFlag(item.propName, next)} />)}
  </div>;
  }
}
export default ReadingSwitches;
