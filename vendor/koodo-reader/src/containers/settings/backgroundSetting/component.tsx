import React from "react";
import { AssetImport, AssetList } from "../../../reader-ui/settings/AssetSettings";
import { SettingsSection } from "../../../reader-ui/settings/SettingsFields";
import { Button } from "../../../reader-ui/primitives/Controls";
import { Dialog } from "../../../reader-ui/overlays/Dialog";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import { SettingInfoProps, SettingInfoState, BackgroundImage } from "./interface";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import toast from "react-hot-toast";
import { applyAppBackgroundImage } from "../../../utils/reader/launchUtil";
import BackgroundUtil from "../../../utils/file/backgroundUtil";
class BackgroundSetting extends React.Component<SettingInfoProps, SettingInfoState> {
  constructor(props: SettingInfoProps) {
    super(props);
    this.state = {
      images: [],
      loadedUrls: {},
      previewImage: null,
      appBackgroundId: ConfigService.getReaderConfig("appBackgroundImage") || "",
      readerBackgroundId: ConfigService.getReaderConfig("readerBackgroundImage") || "",
      isLoading: true
    };
  }
  componentDidMount() {
    this.loadAllImages();
  }
  loadAllImages = async () => {
    this.setState({
      isLoading: true
    });
    const ids = BackgroundUtil.getImageIds();
    const images: BackgroundImage[] = [];
    const loadedUrls: Record<string, string> = {};
    for (const id of ids) {
      const meta = BackgroundUtil.getImageMeta(id);
      if (!meta) continue;
      images.push({
        id,
        name: meta.name,
        extension: meta.extension,
        textColor: meta.textColor,
        backgroundColor: meta.backgroundColor
      });
      const url = await BackgroundUtil.loadImage(id, meta.extension);
      if (url) loadedUrls[id] = url;
    }
    this.setState({
      images,
      loadedUrls,
      isLoading: false
    });
  };
  handleFileChange = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.readAsDataURL(file);
    });
    if (!dataUrl) throw new Error('图片为空');
    const id = Date.now().toString(),
      {
        extension
      } = BackgroundUtil.convertDataUrl(dataUrl),
      {
        backgroundColor,
        textColor
      } = await BackgroundUtil.analyzeImageColors(dataUrl);
    await BackgroundUtil.saveImage(id, dataUrl);
    BackgroundUtil.saveImageMeta(id, {
      name: file.name,
      extension,
      backgroundColor,
      textColor
    });
    BackgroundUtil.addImageId(id);
    this.setState(prev => ({
      images: [...prev.images, {
        id,
        name: file.name,
        extension,
        backgroundColor,
        textColor
      }],
      loadedUrls: {
        ...prev.loadedUrls,
        [id]: dataUrl
      }
    }));
  };
  handlePreview = (image: BackgroundImage) => {
    this.setState({
      previewImage: image
    });
  };
  handleClosePreview = () => {
    this.setState({
      previewImage: null
    });
  };
  handleSetAppBackground = (image: BackgroundImage) => {
    ConfigService.setReaderConfig("appBackgroundImage", image.id);
    this.setState({
      appBackgroundId: image.id
    });
    applyAppBackgroundImage();
    toast.success(this.props.t("Change successful"));
  };
  handleClearAppBackground = () => {
    ConfigService.setReaderConfig("appBackgroundImage", "");
    this.setState({
      appBackgroundId: ""
    });
    applyAppBackgroundImage();
    toast.success(this.props.t("Change successful"));
  };
  handleSetReaderBackground = (image: BackgroundImage) => {
    ConfigService.setReaderConfig("readerBackgroundImage", image.id);
    if (image.textColor) {
      ConfigService.setReaderConfig("textColor", image.textColor);
    }
    if (image.backgroundColor) {
      ConfigService.setReaderConfig("backgroundColor", image.backgroundColor);
    }
    this.setState({
      readerBackgroundId: image.id
    });
    this.props.handleReaderBackgroundImage?.(image.id);
    toast.success(this.props.t("Change successful"));
  };
  handleClearReaderBackground = () => {
    ConfigService.setReaderConfig("readerBackgroundImage", "");
    this.setState({
      readerBackgroundId: ""
    });
    this.props.handleReaderBackgroundImage?.("");
    toast.success(this.props.t("Change successful"));
    ConfigService.setReaderConfig("textColor", "");
    ConfigService.setReaderConfig("backgroundColor", "");
  };
  handleDelete = async (image: BackgroundImage) => {
    try {
      await BackgroundUtil.deleteImage(image.id);
      BackgroundUtil.deleteImageMeta(image.id);
      BackgroundUtil.removeImageId(image.id);
      const updatedUrls = {
        ...this.state.loadedUrls
      };
      delete updatedUrls[image.id];
      this.setState(prev => ({
        images: prev.images.filter(img => img.id !== image.id),
        loadedUrls: updatedUrls
      }));
      if (this.state.appBackgroundId === image.id) {
        ConfigService.setReaderConfig("appBackgroundImage", "");
        this.setState({
          appBackgroundId: ""
        });
        applyAppBackgroundImage();
      }
      if (this.state.readerBackgroundId === image.id) {
        ConfigService.setReaderConfig("readerBackgroundImage", "");
        this.setState({
          readerBackgroundId: ""
        });
        this.props.handleReaderBackgroundImage?.("");
      }
      toast.success(this.props.t("Deletion successful"));
    } catch (err) {
      console.error(err);
      toast.error(this.props.t("Deletion failed"));
      throw err;
    }
  };
  render() {
    const {
      images,
      loadedUrls,
      isLoading,
      previewImage
    } = this.state;
    return <SettingsSection title="背景图片"><AssetImport label="导入本地图片" accept="image/*" onImport={this.handleFileChange} /><AssetList itemLabel="背景图片" loading={isLoading} items={images.map(image => ({
        id: image.id,
        name: image.name,
        description: [this.state.appBackgroundId === image.id ? '应用背景' : '', this.state.readerBackgroundId === image.id ? '阅读背景' : ''].filter(Boolean).join(' · ') || '尚未使用',
        preview: loadedUrls[image.id] ? <img className={css.assetThumb} src={loadedUrls[image.id]} alt="" /> : undefined
      }))} onPreview={id => this.handlePreview(images.find(image => image.id === id)!)} onRemove={id => this.handleDelete(images.find(image => image.id === id)!)} />{previewImage && <Dialog open label={previewImage.name} onClose={this.handleClosePreview} footer={<><Button onClick={() => this.state.appBackgroundId === previewImage.id ? this.handleClearAppBackground() : this.handleSetAppBackground(previewImage)}>{this.state.appBackgroundId === previewImage.id ? '清除应用背景' : '设为应用背景'}</Button><Button onClick={() => this.state.readerBackgroundId === previewImage.id ? this.handleClearReaderBackground() : this.handleSetReaderBackground(previewImage)}>{this.state.readerBackgroundId === previewImage.id ? '清除阅读背景' : '设为阅读背景'}</Button></>}><img className={css.assetPreview} src={loadedUrls[previewImage.id] || ''} alt={previewImage.name} /></Dialog>}</SettingsSection>;
  }
}
export default BackgroundSetting;
