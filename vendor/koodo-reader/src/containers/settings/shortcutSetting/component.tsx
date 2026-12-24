import React from "react";
import { Trans } from "react-i18next";
import { isElectron } from "react-device-detect";
import toast from "react-hot-toast";
import { shortcutList } from "../../../constants/shortcutList";
import { ShortcutAction, ShortcutConfig, findShortcutConflict, formatShortcut, getShortcutConfig, parseKeyEvent, resetShortcutConfig, saveShortcutConfig } from "../../../utils/reader/shortcutUtil";
import { ShortcutSettingProps, ShortcutSettingState } from "./interface";
import { Button } from "../../../reader-ui/primitives/Controls";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
class ShortcutSetting extends React.Component<ShortcutSettingProps, ShortcutSettingState> {
  config: ShortcutConfig;
  constructor(props: ShortcutSettingProps) {
    super(props);
    this.config = getShortcutConfig();
    this.state = {
      recording: null
    };
  }
  componentDidMount() {
    window.addEventListener("keydown", this.handleRecordKeyDown, true);
  }
  componentWillUnmount() {
    window.removeEventListener("keydown", this.handleRecordKeyDown, true);
  }
  persistConfig = () => {
    saveShortcutConfig(this.config);
    this.forceUpdate();
  };
  handleRecordKeyDown = (event: KeyboardEvent) => {
    const {
      recording
    } = this.state;
    if (!recording) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.keyCode === 27) {
      const action = (recording.action as ShortcutAction);
      if (this.config[action][recording.index]?.keyCode === 0) {
        this.config[action] = this.config[action].filter((_, i) => i !== recording.index);
        this.persistConfig();
      }
      this.setState({
        recording: null
      });
      return;
    }
    const binding = parseKeyEvent(event);
    if (!binding) return;
    const action = (recording.action as ShortcutAction);
    const conflict = findShortcutConflict(this.config, action, binding, recording.index);
    if (conflict) {
      toast.error(this.props.t("Shortcut conflict"));
      return;
    }
    this.config[action][recording.index] = binding;
    this.persistConfig();
    this.setState({
      recording: null
    });
    toast.success(this.props.t("Change successful"));
  };
  startRecording = (action: ShortcutAction, index: number) => {
    this.setState({
      recording: {
        action,
        index
      }
    });
  };
  addBinding = (action: ShortcutAction) => {
    const bindings = this.config[action];
    this.config[action] = [...bindings, {
      keyCode: 0
    }];
    this.startRecording(action, bindings.length);
  };
  removeBinding = (action: ShortcutAction, index: number) => {
    if (this.config[action].length <= 1) {
      toast.error(this.props.t("At least one shortcut required"));
      return;
    }
    this.config[action] = this.config[action].filter((_, i) => i !== index);
    if (this.state.recording?.action === action && this.state.recording.index === index) {
      this.setState({
        recording: null
      });
    }
    this.persistConfig();
    toast.success(this.props.t("Change successful"));
  };
  handleReset = () => {
    this.config = resetShortcutConfig();
    this.setState({
      recording: null
    });
    toast.success(this.props.t("Reset successful"));
  };
  render() {
    return <div className={css.fields}>{shortcutList.filter(item => !item.isElectron || isElectron).map(item => <section className={css.shortcutRow} key={item.action}><div className={css.row}><div><h3>{this.props.t(item.title)}</h3><p>{this.props.t(item.desc)}</p></div><Button onClick={() => this.addBinding(item.action)}>{this.props.t("Customize")}</Button></div><div className={css.actions}>{this.config[item.action].map((binding, index) => <div className={css.shortcutChip} key={index}><Button aria-label={`${this.props.t(item.title)}：修改快捷键 ${index + 1}`} onClick={() => this.startRecording(item.action, index)}>{this.state.recording?.action === item.action && this.state.recording.index === index ? this.props.t("Press shortcut keys...") : binding.keyCode === 0 ? '…' : formatShortcut(binding)}</Button><Button aria-label={`${this.props.t(item.title)}：移除快捷键 ${index + 1}`} onClick={() => this.removeBinding(item.action, index)}>移除</Button></div>)}</div></section>)}<Button onClick={this.handleReset}>{this.props.t("Reset shortcuts to default")}</Button></div>;
  }
}
export default ShortcutSetting;
