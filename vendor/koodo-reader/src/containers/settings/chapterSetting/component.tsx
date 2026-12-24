import React from "react";
import { SettingsSection } from "../../../reader-ui/settings/SettingsFields";
import { SettingsFormDialog } from "../../../reader-ui/settings/SettingsFormDialog";
import { AssetList } from "../../../reader-ui/settings/AssetSettings";
import { Input, Field, Button } from "../../../reader-ui/primitives/Controls";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import { SettingInfoProps, SettingInfoState, TxtParser } from "./interface";
import { Trans } from "react-i18next";
import toast from "react-hot-toast";
import { ConfigService, KookitConfig } from "../../../assets/lib/kookit-extra-browser.min";
class ChapterSetting extends React.Component<SettingInfoProps, SettingInfoState> {
  constructor(props: SettingInfoProps) {
    super(props);
    this.state = {
      parserList: ConfigService.getAllListConfig("txtParserList") || [],
      isAddNew: false,
      isEditing: false,
      editingLabel: "",
      formLabel: "",
      formRegex: ""
    };
  }
  fetchParserList = () => {
    this.setState({
      parserList: ConfigService.getAllListConfig("txtParserList") || []
    });
  };
  openAddForm = () => {
    this.setState({
      isAddNew: true,
      isEditing: false,
      editingLabel: "",
      formLabel: "",
      formRegex: ""
    });
  };
  openEditForm = (parserLabel: string) => {
    const parserObj = (ConfigService.getObjectConfig(parserLabel, "txtParsers", null) as TxtParser | null);
    this.setState({
      isAddNew: false,
      isEditing: true,
      editingLabel: parserLabel,
      formLabel: parserObj?.label || parserLabel,
      formRegex: parserObj?.regex || ""
    });
  };
  handleCancel = () => {
    this.setState({
      isAddNew: false,
      isEditing: false,
      editingLabel: "",
      formLabel: "",
      formRegex: ""
    });
  };
  handleSave = () => {
    const {
      formLabel,
      formRegex,
      isEditing,
      editingLabel
    } = this.state;
    const label = formLabel.trim();
    const regex = formRegex.trim();
    if (!label) {
      throw new Error(this.props.t("Please enter parser name"));
    }
    if (!regex) {
      throw new Error(this.props.t("Please enter parser regex"));
    }
    try {
      new RegExp(regex);
    } catch {
      throw new Error("请输入有效的章节正则表达式");
    }
    // Check duplicate label
    if (!isEditing || label !== editingLabel) {
      const existingList = ConfigService.getAllListConfig("txtParserList") || [];
      if (existingList.includes(label)) {
        throw new Error(this.props.t("Parser name already exists"));
      }
    }
    if (isEditing && editingLabel) {
      if (label !== editingLabel) {
        ConfigService.deleteListConfig(editingLabel, "txtParserList");
        ConfigService.setObjectConfig(editingLabel, null, "txtParsers");
      }
      ConfigService.setObjectConfig(label, {
        label,
        value: label,
        regex
      }, "txtParsers");
      if (label !== editingLabel) {
        ConfigService.setListConfig(label, "txtParserList");
      }
      toast.success(this.props.t("Modification successful"));
    } else {
      ConfigService.setObjectConfig(label, {
        label,
        value: label,
        regex
      }, "txtParsers");
      ConfigService.setListConfig(label, "txtParserList");
      toast.success(this.props.t("Addition successful"));
    }
    this.fetchParserList();
    this.handleCancel();
  };
  handleDelete = (parserLabel: string) => {
    ConfigService.deleteListConfig(parserLabel, "txtParserList");
    ConfigService.setObjectConfig(parserLabel, null, "txtParsers");
    this.fetchParserList();
    toast.success(this.props.t("Deletion successful"));
  };
  render() {
    const {
      parserList,
      isAddNew,
      isEditing,
      formLabel,
      formRegex
    } = this.state;
    return <><SettingsSection title="TXT 章节解析"><Button onClick={this.openAddForm}>添加 TXT 解析器</Button><AssetList itemLabel="章节解析器" previewLabel="编辑" loading={false} items={parserList.map(label => ({
          id: label,
          name: label,
          description: ConfigService.getObjectConfig(label, 'txtParsers', null)?.regex || ''
        }))} onPreview={this.openEditForm} onRemove={async label => this.handleDelete(label)} /></SettingsSection><SettingsSection title="内置解析器">{KookitConfig.ContentRegxConfig.map(parser => <div className={css.field} key={parser.label}><strong>{this.props.t(parser.label)}</strong>{parser.subtitle && <p>{this.props.t(parser.subtitle)}</p>}{parser.regex && <p>{parser.regex}</p>}</div>)}</SettingsSection>{(isAddNew || isEditing) && <SettingsFormDialog label={isEditing ? '编辑章节解析器' : '添加章节解析器'} onClose={this.handleCancel} onSave={this.handleSave}><Field label="解析器名称"><Input autoFocus value={formLabel} onChange={e => this.setState({
            formLabel: e.currentTarget.value
          })} /></Field><Field label="章节正则表达式"><Input value={formRegex} onChange={e => this.setState({
            formRegex: e.currentTarget.value
          })} /></Field></SettingsFormDialog>}</>;
  }
}
export default ChapterSetting;
