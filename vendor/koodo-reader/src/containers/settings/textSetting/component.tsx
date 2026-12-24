import React from "react";
import { SettingsSection } from "../../../reader-ui/settings/SettingsFields";
import { SettingsFormDialog } from "../../../reader-ui/settings/SettingsFormDialog";
import { AssetList } from "../../../reader-ui/settings/AssetSettings";
import { Input, Field, Button, Select } from "../../../reader-ui/primitives/Controls";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import { TextRule, TextSettingProps, TextSettingState } from "./interface";
import { Trans } from "react-i18next";
import toast from "react-hot-toast";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import BookUtil from "../../../utils/file/bookUtil";
class TextSetting extends React.Component<TextSettingProps, TextSettingState> {
  constructor(props: TextSettingProps) {
    super(props);
    this.state = {
      ruleList: ConfigService.getAllListConfig("textRuleList") || [],
      bookNamesMap: {},
      isFormOpen: false,
      isEditing: false,
      editingId: "",
      formType: "replace",
      formPattern: "",
      formReplacement: "",
      formMatchType: "plain",
      formScope: "all",
      formBookKey: ""
    };
  }
  componentDidMount(): void {
    this.loadBookNamesMap();
  }
  componentDidUpdate(prevProps: TextSettingProps): void {
    if (prevProps.books !== this.props.books) {
      this.loadBookNamesMap();
    }
  }
  getBookKeys = () => {
    const bookKeys = (this.props.books || []).map(book => book.key);
    const ruleBookKeys = (ConfigService.getAllListConfig("textRuleList") || []).map(id => this.getRule(id)).filter((rule): rule is TextRule => !!rule && rule.scope === "book" && !!rule.bookKey).map(rule => (rule.bookKey as string));
    return Array.from(new Set([...bookKeys, ...ruleBookKeys]));
  };
  loadBookNamesMap = async () => {
    const bookKeys = this.getBookKeys();
    if (bookKeys.length === 0) {
      this.setState({
        bookNamesMap: {}
      });
      return;
    }
    const bookNamesMap = await BookUtil.getBookNamesMapByKeys(bookKeys);
    this.setState({
      bookNamesMap
    });
  };
  fetchRuleList = () => {
    this.setState({
      ruleList: ConfigService.getAllListConfig("textRuleList") || []
    });
    this.loadBookNamesMap();
  };
  getRule = (ruleId: string): TextRule | null => {
    return (ConfigService.getObjectConfig(ruleId, "textRules", null) as TextRule | null);
  };
  resetForm = () => {
    this.setState({
      isFormOpen: false,
      isEditing: false,
      editingId: "",
      formType: "replace",
      formPattern: "",
      formReplacement: "",
      formMatchType: "plain",
      formScope: "all",
      formBookKey: ""
    });
  };
  openAddForm = (type: "replace" | "delete") => {
    this.setState({
      isFormOpen: true,
      isEditing: false,
      editingId: "",
      formType: type,
      formPattern: "",
      formReplacement: "",
      formMatchType: "plain",
      formScope: "all",
      formBookKey: ""
    });
  };
  openEditForm = (ruleId: string) => {
    const rule = this.getRule(ruleId);
    if (!rule) return;
    this.setState({
      isFormOpen: true,
      isEditing: true,
      editingId: ruleId,
      formType: rule.type,
      formPattern: rule.pattern,
      formReplacement: rule.replacement || "",
      formMatchType: rule.matchType,
      formScope: rule.scope,
      formBookKey: rule.bookKey || ""
    });
  };
  handleCancel = () => {
    this.resetForm();
  };
  validateRegex = (pattern: string): boolean => {
    try {
      new RegExp(pattern);
      return true;
    } catch {
      return false;
    }
  };
  handleSave = () => {
    const {
      formType,
      formPattern,
      formReplacement,
      formMatchType,
      formScope,
      formBookKey,
      isEditing,
      editingId,
      bookNamesMap
    } = this.state;
    const pattern = formPattern.trim();
    const replacement = formReplacement.trim();
    if (!pattern) {
      throw new Error(this.props.t("Please enter match pattern"));
    }
    if (formType === "replace" && !replacement) {
      throw new Error(this.props.t("Please enter replacement"));
    }
    if (formScope === "book" && !formBookKey) {
      throw new Error(this.props.t("Please select a book"));
    }
    if (formMatchType === "regex" && !this.validateRegex(pattern)) {
      throw new Error(this.props.t("Invalid regex pattern"));
    }
    const selectedBookName = bookNamesMap[formBookKey];
    const rule: TextRule = {
      id: isEditing && editingId ? editingId : `${Date.now()}`,
      type: formType,
      pattern,
      matchType: formMatchType,
      scope: formScope
    };
    if (formType === "replace") {
      rule.replacement = replacement;
    }
    if (formScope === "book") {
      rule.bookKey = formBookKey;
      rule.bookName = selectedBookName || "";
    }
    if (isEditing && editingId) {
      ConfigService.setObjectConfig(editingId, rule, "textRules");
      toast.success(this.props.t("Modification successful"));
    } else {
      ConfigService.setObjectConfig(rule.id, rule, "textRules");
      ConfigService.setListConfig(rule.id, "textRuleList");
      toast.success(this.props.t("Addition successful"));
    }
    this.fetchRuleList();
    this.resetForm();
  };
  handleDelete = (ruleId: string) => {
    ConfigService.deleteListConfig(ruleId, "textRuleList");
    ConfigService.setObjectConfig(ruleId, null, "textRules");
    this.fetchRuleList();
    toast.success(this.props.t("Deletion successful"));
  };
  renderScopeLabel = (rule: TextRule) => {
    if (rule.scope === "book" && rule.bookName) {
      return rule.bookName;
    }
    return this.props.t("All books");
  };
  renderMatchTypeLabel = (matchType: string) => {
    return matchType === "regex" ? this.props.t("Regular expression") : this.props.t("Plain text");
  };
  render() {
    const s = this.state,
      bookKeys = Array.from(new Set([...(this.props.books || []).map(book => book.key), ...(s.formBookKey ? [s.formBookKey] : [])]));
    const lists = (type: "replace" | "delete") => <SettingsSection title={type === 'replace' ? '文本替换规则' : '文本删除规则'}><Button onClick={() => this.openAddForm(type)}>{type === 'replace' ? '添加替换规则' : '添加删除规则'}</Button><AssetList itemLabel="文本规则" previewLabel="编辑" loading={false} items={s.ruleList.map(id => this.getRule(id)).filter((rule): rule is TextRule => !!rule && rule.type === type).map(rule => ({
        id: rule.id,
        name: rule.pattern,
        description: [this.renderMatchTypeLabel(rule.matchType), this.renderScopeLabel(rule), ...(rule.type === 'replace' ? ['替换为：' + (rule.replacement || '')] : [])].join(' · ')
      }))} onPreview={this.openEditForm} onRemove={async id => this.handleDelete(id)} /></SettingsSection>;
    return <div className={css.fields}>{lists('replace')}{lists('delete')}{s.isFormOpen && <SettingsFormDialog label={s.isEditing ? '编辑文本规则' : '添加文本规则'} onClose={this.handleCancel} onSave={this.handleSave}><Select label="匹配方式" value={s.formMatchType} onChange={value => this.setState({
          formMatchType: (value as 'regex' | 'plain')
        })} options={[{
          value: 'plain',
          label: '普通文本'
        }, {
          value: 'regex',
          label: '正则表达式'
        }]} /><Field label="匹配内容"><Input autoFocus value={s.formPattern} onChange={e => this.setState({
            formPattern: e.currentTarget.value
          })} /></Field>{s.formType === 'replace' && <Field label="替换为"><Input value={s.formReplacement} onChange={e => this.setState({
            formReplacement: e.currentTarget.value
          })} /></Field>}<Select label="应用范围" value={s.formScope === 'all' ? 'all' : 'book:' + s.formBookKey} onChange={value => this.setState(value === 'all' ? {
          formScope: 'all',
          formBookKey: ''
        } : {
          formScope: 'book',
          formBookKey: value.slice(5)
        })} options={[{
          value: 'all',
          label: '全部图书'
        }, ...bookKeys.map(key => ({
          value: 'book:' + key,
          label: s.bookNamesMap[key] || '所选图书'
        }))]} /></SettingsFormDialog>}</div>;
  }
}
export default TextSetting;
