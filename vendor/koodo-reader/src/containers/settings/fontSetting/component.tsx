import React from "react";
import { AssetImport, AssetList } from "../../../reader-ui/settings/AssetSettings";
import { SettingsSection } from "../../../reader-ui/settings/SettingsFields";
import { Button, Message } from "../../../reader-ui/primitives/Controls";
import { Dialog } from "../../../reader-ui/overlays/Dialog";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import { SettingInfoProps, SettingInfoState, InstalledFont } from "./interface";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import toast from "react-hot-toast";
import FontUtil from "../../../utils/file/fontUtil";
import { applyCustomSystemFont } from "../../../utils/reader/launchUtil";
class FontSetting extends React.Component<SettingInfoProps, SettingInfoState> {
  constructor(props: SettingInfoProps) {
    super(props);
    this.state = {
      fonts: [],
      loadedUrls: {},
      isLoading: true,
      previewFont: null,
      previewLoading: false,
      appFontKey: ConfigService.getReaderConfig("systemFont") || "",
      readerFontKey: ConfigService.getReaderConfig("fontFamily") || "",
      expandedFamily: "",
      downloadingId: "",
      downloadProgress: 0
    };
  }
  componentDidMount() {
    this.loadAllFonts();
    window.addEventListener("font-list-changed", this.loadAllFonts);
  }
  componentWillUnmount() {
    window.removeEventListener("font-list-changed", this.loadAllFonts);
    Object.values(this.state.loadedUrls).forEach(url => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    });
  }
  loadAllFonts = async () => {
    this.setState({
      isLoading: true
    });
    const ids = FontUtil.getFontIds();
    const fonts: InstalledFont[] = [];
    for (const id of ids) {
      const meta = FontUtil.getFontMeta(id);
      if (!meta) continue;
      fonts.push({
        key: id,
        ...meta
      });
    }
    this.setState({
      fonts,
      isLoading: false,
      appFontKey: ConfigService.getReaderConfig("systemFont") || "",
      readerFontKey: ConfigService.getReaderConfig("fontFamily") || ""
    });
  };
  handleFileChange = async (file: File) => {
    const ext = FontUtil.getFontExtension(file.name);
    if (!FontUtil.isValidFontExtension(ext)) {
      throw new Error(this.props.t("Only ttf, otf, woff files are supported"));
    }
    const fontKey = FontUtil.normalizeFontName(file.name);
    if (FontUtil.getFontMeta(fontKey)) {
      throw new Error(this.props.t("Font already exists"));
    }
    try {
      const arrayBuffer = await file.arrayBuffer();
      await FontUtil.saveFont(fontKey, arrayBuffer, ext);
      const label = file.name.replace(/\.[^.]+$/, "");
      FontUtil.saveFontMeta(fontKey, {
        label,
        value: fontKey,
        type: ext
      });
      FontUtil.addFontId(fontKey);
      const newFont: InstalledFont = {
        key: fontKey,
        label,
        value: fontKey,
        type: ext
      };
      this.setState(prev => ({
        fonts: [...prev.fonts, newFont]
      }));
      FontUtil.notifyFontListChanged();
      toast.success(this.props.t("Font added successfully"));
    } catch (err) {
      console.error(err);
      toast.error(this.props.t("Import failed"));
      throw err;
    }
  };
  handleDelete = async (font: InstalledFont) => {
    try {
      await FontUtil.deleteFont(font.key);
      FontUtil.deleteFontMeta(font.key);
      FontUtil.removeFontId(font.key);
      FontUtil.clearFontReferences(font.key);
      const updatedUrls = {
        ...this.state.loadedUrls
      };
      if (updatedUrls[font.key]?.startsWith("blob:")) {
        URL.revokeObjectURL(updatedUrls[font.key]);
      }
      delete updatedUrls[font.key];
      this.setState(prev => ({
        fonts: prev.fonts.filter(f => f.key !== font.key),
        loadedUrls: updatedUrls,
        previewFont: prev.previewFont?.key === font.key ? null : prev.previewFont,
        previewLoading: prev.previewFont?.key === font.key ? false : prev.previewLoading,
        appFontKey: prev.appFontKey === font.key ? "" : prev.appFontKey,
        readerFontKey: prev.readerFontKey === font.key ? "" : prev.readerFontKey
      }));
      FontUtil.notifyFontListChanged();
      toast.success(this.props.t("Deletion successful"));
    } catch (err) {
      console.error(err);
      toast.error(this.props.t("Deletion failed"));
      throw err;
    }
  };
  handlePreview = async (font: InstalledFont) => {
    this.setState({
      previewFont: font,
      previewLoading: true
    });
    let url = this.state.loadedUrls[font.key];
    if (!url) {
      url = await FontUtil.getFontUrl(font.key);
      if (!url) {
        toast.error(this.props.t("Import failed"));
        this.setState({
          previewFont: null,
          previewLoading: false
        });
        return;
      }
      await new Promise<void>(resolve => {
        this.setState(prev => ({
          loadedUrls: {
            ...prev.loadedUrls,
            [font.key]: url
          }
        }), resolve);
      });
    }
    try {
      await document.fonts.load(`16px "${font.key}"`);
    } catch {
      // font may still render via @font-face injection
    }
    this.setState({
      previewLoading: false
    });
  };
  handleClosePreview = () => {
    this.setState({
      previewFont: null,
      previewLoading: false
    });
  };
  handleSetAppFont = async (font: InstalledFont) => {
    ConfigService.setReaderConfig("systemFont", font.key);
    await applyCustomSystemFont();
    this.setState({
      appFontKey: font.key
    });
    FontUtil.notifyFontListChanged();
    toast.success(this.props.t("Change successful"));
  };
  handleClearAppFont = async () => {
    ConfigService.setReaderConfig("systemFont", "");
    await applyCustomSystemFont();
    this.setState({
      appFontKey: ""
    });
    FontUtil.notifyFontListChanged();
    toast.success(this.props.t("Change successful"));
  };
  handleSetReaderFont = (font: InstalledFont) => {
    ConfigService.setReaderConfig("fontFamily", font.key);
    this.setState({
      readerFontKey: font.key
    });
    FontUtil.notifyFontListChanged();
    this.props.renderBookFunc?.();
    toast.success(this.props.t("Change successful"));
  };
  handleClearReaderFont = () => {
    ConfigService.setReaderConfig("fontFamily", "");
    this.setState({
      readerFontKey: ""
    });
    FontUtil.notifyFontListChanged();
    this.props.renderBookFunc?.();
    toast.success(this.props.t("Change successful"));
  };
  renderFontPreviewStyle = (fontKey: string, url: string) => {
    if (!url) return {};
    return ({
      fontFamily: `"${fontKey}"`,
      // @ts-ignore
      "--font-face": `@font-face { font-family: "${fontKey}"; src: url("${url}"); }`
    } as React.CSSProperties);
  };
  injectFontFace = (fontKey: string, url: string) => {
    if (!url) return null;
    const styleId = `font-preview-${fontKey}`;
    return <style key={styleId}>{`
        @font-face {
          font-family: "${fontKey}";
          src: url("${url}");
        }
      `}</style>;
  };
  render() {
    const {
      fonts,
      loadedUrls,
      isLoading,
      previewFont,
      previewLoading
    } = this.state;
    return <SettingsSection title="字体资源"><AssetImport label="导入本地字体" accept=".ttf,.otf,.woff" onImport={this.handleFileChange} /><AssetList itemLabel="字体" loading={isLoading} items={fonts.map(font => ({
        id: font.key,
        name: font.label,
        description: [font.type.toUpperCase(), this.state.appFontKey === font.key ? '应用字体' : '', this.state.readerFontKey === font.key ? '阅读字体' : ''].filter(Boolean).join(' · ')
      }))} onPreview={id => this.handlePreview(fonts.find(font => font.key === id)!)} onRemove={id => this.handleDelete(fonts.find(font => font.key === id)!)} />{previewFont && <Dialog open label={previewFont.label} onClose={this.handleClosePreview} footer={<><Button disabled={previewLoading} onClick={() => this.state.appFontKey === previewFont.key ? this.handleClearAppFont() : this.handleSetAppFont(previewFont)}>{this.state.appFontKey === previewFont.key ? '清除应用字体' : '设为应用字体'}</Button><Button disabled={previewLoading} onClick={() => this.state.readerFontKey === previewFont.key ? this.handleClearReaderFont() : this.handleSetReaderFont(previewFont)}>{this.state.readerFontKey === previewFont.key ? '清除阅读字体' : '设为阅读字体'}</Button></>}>{this.injectFontFace(previewFont.key, loadedUrls[previewFont.key])}{previewLoading ? <Message>正在加载字体…</Message> : <div className={css.fontPreview} style={this.renderFontPreviewStyle(previewFont.key, loadedUrls[previewFont.key])}><p>Aa 字体 123</p><p>The quick brown fox jumps over the lazy dog. 天地玄黄，宇宙洪荒。</p></div>}</Dialog>}</SettingsSection>;
  }
}
export default FontSetting;
