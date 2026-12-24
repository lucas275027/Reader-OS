import React from "react";
import { AssetList } from "../../../reader-ui/settings/AssetSettings";
import { SettingsSection } from "../../../reader-ui/settings/SettingsFields";
import { Button } from "../../../reader-ui/primitives/Controls";
import { SettingInfoProps, SettingInfoState } from "./interface";
import { Trans } from "react-i18next";
import toast from "react-hot-toast";
import DictUtil, { DictMeta } from "../../../utils/file/dictUtil";
import { getFileNameWithoutExtension } from "../../../utils/common";
class DictSetting extends React.Component<SettingInfoProps, SettingInfoState> {
  constructor(props: SettingInfoProps) {
    super(props);
    this.state = {
      dicts: [],
      isLoading: true
    };
  }
  componentDidMount() {
    this.loadDicts();
  }
  loadDicts = () => {
    const ids = DictUtil.getDictIds();
    const dicts: DictMeta[] = [];
    for (const id of ids) {
      const meta = DictUtil.getDictMeta(id);
      if (meta) dicts.push(meta);
    }
    this.setState({
      dicts,
      isLoading: false
    });
  };
  handleImportClick = async () => {
    const {
      ipcRenderer
    } = (window as any).require("electron");
    const path = (window as any).require("path");
    const filePath: string | undefined = await ipcRenderer.invoke("select-file", {
      filters: [{
        name: "MDict",
        extensions: ["mdx"]
      }]
    });
    if (!filePath) return;
    const ext = path.extname(filePath).replace(/^\./, "").toLowerCase();
    const id = Date.now().toString();
    const meta: Omit<DictMeta, "id"> = {
      name: getFileNameWithoutExtension(filePath),
      extension: ext
    };
    try {
      DictUtil.saveDictFromPath(id, filePath);
      DictUtil.saveDictMeta(id, meta);
      DictUtil.addDictId(id);
      const newDict: DictMeta = {
        id,
        ...meta
      };
      this.setState(prev => ({
        dicts: [...prev.dicts, newDict]
      }));
      this.props.handleFetchPlugins();
      toast.success(this.props.t("Import successful"));
    } catch (err) {
      console.error(err);
      toast.error(this.props.t("Import failed"));
    }
  };
  handleDelete = async (dict: DictMeta) => {
    try {
      await DictUtil.deleteDict(dict.id);
      DictUtil.deleteDictMeta(dict.id);
      DictUtil.removeDictId(dict.id);
      this.setState(prev => ({
        dicts: prev.dicts.filter(d => d.id !== dict.id)
      }));
      this.props.handleFetchPlugins();
      toast.success(this.props.t("Deletion successful"));
    } catch (err) {
      console.error(err);
      toast.error(this.props.t("Deletion failed"));
      throw err;
    }
  };
  render() {
    return <SettingsSection title="本地词典"><Button onClick={this.handleImportClick}>导入 MDX 词典</Button><AssetList itemLabel="词典" loading={this.state.isLoading} items={this.state.dicts.map(dict => ({
        id: dict.id,
        name: dict.name,
        description: dict.extension.toUpperCase()
      }))} onRemove={id => this.handleDelete(this.state.dicts.find(dict => dict.id === id)!)} /></SettingsSection>;
  }
}
export default DictSetting;
