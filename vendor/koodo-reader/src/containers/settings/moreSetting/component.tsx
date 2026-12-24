import React from "react";
import { Trans } from "react-i18next";
import { MoreSettingProps, MoreSettingState } from "./interface";
import toast from "react-hot-toast";
import { TokenService } from "../../../assets/lib/kookit-extra-browser.min";
import { clearProtection, getBiometricCapability, getBiometricErrorMessage, promptBiometricAuth, setProtectionBiometric, verifyPassword, verifyPin, setProtectionPassword, setProtectionPin } from "../../../utils/reader/protectionUtil";
import { SettingsToggle } from "../../../reader-ui/settings/SettingsFields";
import { Dialog } from "../../../reader-ui/overlays/Dialog";
import { Button, Select, Input, Field, Message } from "../../../reader-ui/primitives/Controls";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import i18n from "../../../i18n";
class MoreSetting extends React.Component<MoreSettingProps, MoreSettingState> {
  active = true;
  promptCallback: ((value: string | false) => void) | null = null;
  methodOptions: {
    value: string;
    label: string;
  }[] = [];
  askPassword = (title: string, confirm?: string): Promise<string | false> => new Promise(resolve => {
    this.promptCallback = resolve;
    this.setState({
      prompt: {
        kind: 'password',
        title,
        confirm: !!confirm
      },
      promptValue: '',
      promptRepeat: '',
      promptError: ''
    });
  });
  askMethod = (title: string, options: {
    value: string;
    label: string;
  }[]): Promise<string | false> => new Promise(resolve => {
    this.methodOptions = options;
    this.promptCallback = resolve;
    this.setState({
      prompt: {
        kind: 'method',
        title: this.props.t(title),
        confirm: false
      },
      promptValue: options[0]?.value || '',
      promptRepeat: '',
      promptError: ''
    });
  });
  finishPrompt = (value: string | false) => {
    const callback = this.promptCallback;
    this.promptCallback = null;
    this.setState({
      prompt: null,
      promptValue: '',
      promptRepeat: '',
      promptError: ''
    });
    callback?.(value);
  };
  componentWillUnmount() {
    this.active = false;
    this.promptCallback?.(false);
    this.state.pinCallback?.(false);
  }
  constructor(props: MoreSettingProps) {
    super(props);
    this.state = {
      protectionLoading: true,
      prompt: null,
      promptValue: '',
      promptRepeat: '',
      promptError: '',
      protectionMethod: "",
      biometricAvailable: false,
      pinInputMode: "none",
      pinValue: "",
      pinFirstValue: "",
      pinCallback: null
    };
  }
  componentDidMount() {
    this.loadProtection();
  }
  loadProtection = () => {
    this.setState({
      protectionLoading: true,
      promptError: ''
    });
    return Promise.all([TokenService.getToken("protection_method"), getBiometricCapability()]).then(([method, biometricCapability]) => {
      if (this.active) this.setState({
        protectionLoading: false,
        protectionMethod: method || "",
        biometricAvailable: biometricCapability.available
      });
    }).catch(reason => {
      if (this.active) this.setState({
        promptError: reason instanceof Error ? reason.message : '无法读取保护设置'
      });
    });
  };
  showPinKeypad = (mode: "setup" | "verify"): Promise<string | false> => {
    return new Promise(resolve => {
      this.setState({
        pinInputMode: mode === "setup" ? "setup-enter" : "verify",
        pinValue: "",
        pinFirstValue: "",
        pinCallback: resolve
      });
    });
  };
  handlePinDigit = (digit: string) => {
    const {
      pinValue,
      pinInputMode,
      pinFirstValue,
      pinCallback
    } = this.state;
    if (pinValue.length >= 6) return;
    const next = pinValue + digit;
    this.setState({
      pinValue: next
    }, async () => {
      if (next.length === 6) {
        if (pinInputMode === "setup-enter") {
          this.setState({
            pinInputMode: "setup-confirm",
            pinFirstValue: next,
            pinValue: ""
          });
        } else if (pinInputMode === "setup-confirm") {
          if (next === pinFirstValue) {
            this.setState({
              pinInputMode: "none",
              pinValue: "",
              pinFirstValue: ""
            });
            pinCallback && pinCallback(next);
          } else {
            toast.error(this.props.t("PINs do not match, please try again"));
            this.setState({
              pinValue: "",
              pinFirstValue: "",
              pinInputMode: "setup-enter"
            });
          }
        } else if (pinInputMode === "verify") {
          this.setState({
            pinInputMode: "none",
            pinValue: ""
          });
          pinCallback && pinCallback(next);
        }
      }
    });
  };
  handlePinDelete = () => {
    this.setState(s => ({
      pinValue: s.pinValue.slice(0, -1)
    }));
  };
  handlePinCancel = () => {
    const {
      pinCallback
    } = this.state;
    this.setState({
      pinInputMode: "none",
      pinValue: "",
      pinFirstValue: "",
      pinCallback: null
    });
    pinCallback && pinCallback(false);
  };
  verifyCurrentMethod = async (): Promise<boolean> => {
    const {
      protectionMethod
    } = this.state;
    if (protectionMethod === "password") {
      const input = await this.askPassword(i18n.t("Enter your current password"));
      if (!input) return false;
      const ok = await verifyPassword((input as string));
      if (!ok) toast.error(this.props.t("Incorrect password"));
      return ok;
    } else if (protectionMethod === "pin") {
      const pin = await this.showPinKeypad("verify");
      if (pin === false) return false;
      const ok = await verifyPin((pin as string));
      if (!ok) toast.error(this.props.t("Incorrect PIN"));
      return ok;
    } else if (protectionMethod === "biometric") {
      const result = await promptBiometricAuth(i18n.t("Authenticate to change protection settings"));
      if (!result.success) {
        toast.error(getBiometricErrorMessage(result.code, this.props.t));
      }
      return result.success;
    }
    return true;
  };
  handleToggleProtection = async () => {
    const {
      protectionMethod,
      biometricAvailable
    } = this.state;
    if (protectionMethod) {
      const verified = await this.verifyCurrentMethod();
      if (!verified) return;
      await clearProtection();
      this.setState({
        protectionMethod: ""
      });
      toast.success(this.props.t("Change successful"));
    } else {
      const methodOptions: {
        value: string;
        label: string;
      }[] = [{
        value: "password",
        label: "Password"
      }, {
        value: "pin",
        label: "PIN"
      }];
      if (biometricAvailable) {
        methodOptions.push({
          value: "biometric",
          label: "Biometric"
        });
      }
      const method = await this.askMethod("Select protection method", methodOptions);
      if (!method) return;
      await this.setupMethod((method as string));
    }
  };
  handleChangeMethod = async (newMethod: string) => {
    const {
      protectionMethod
    } = this.state;
    if (newMethod === protectionMethod) return;
    const verified = await this.verifyCurrentMethod();
    if (!verified) return;
    await this.setupMethod(newMethod);
  };
  setupMethod = async (method: string) => {
    if (method === "password") {
      const input = await this.askPassword(i18n.t("Enter new password"), i18n.t("Confirm new password"));
      if (!this.active) return;
      if (input === false) return;
      await setProtectionPassword((input as string));
      this.setState({
        protectionMethod: "password"
      });
      toast.success(this.props.t("Change successful"));
    } else if (method === "pin") {
      const pin = await this.showPinKeypad("setup");
      if (pin === false) return;
      await setProtectionPin((pin as string));
      this.setState({
        protectionMethod: "pin"
      });
      toast.success(this.props.t("Change successful"));
    } else if (method === "biometric") {
      if (!this.state.biometricAvailable) {
        toast.error(this.props.t("Biometric authentication is not available on this device"));
        return;
      }
      const result = await promptBiometricAuth(i18n.t("Authenticate to enable biometric protection"));
      if (!result.success) {
        toast.error(getBiometricErrorMessage(result.code, this.props.t));
        return;
      }
      await setProtectionBiometric();
      this.setState({
        protectionMethod: "biometric"
      });
      toast.success(this.props.t("Change successful"));
    }
  };
  render() {
    const s = this.state,
      showBiometric = s.biometricAvailable || s.protectionMethod === 'biometric';
    const pinTitle = this.props.t(s.pinInputMode === 'setup-enter' ? 'Enter new 6-digit PIN' : s.pinInputMode === 'setup-confirm' ? 'Confirm new 6-digit PIN' : 'Enter your current PIN');
    return <div className={css.fields}>{s.protectionLoading && <Message>正在读取保护设置…<Button onClick={this.loadProtection}>重试读取</Button></Message>}<SettingsToggle label={this.props.t('Enable software protection')} description={this.props.t('When enabled, the app will require authentication on every launch')} checked={!!s.protectionMethod} readOnly={s.protectionLoading} onChange={this.handleToggleProtection} />{s.promptError && !s.prompt && <Message error>{s.promptError}</Message>}{!!s.protectionMethod && <Select label={this.props.t('Protection method')} value={s.protectionMethod} onChange={value => this.handleChangeMethod(value).catch(reason => this.setState({
        promptError: reason instanceof Error ? reason.message : '修改失败'
      }))} options={[{
        value: 'password',
        label: this.props.t('Password')
      }, {
        value: 'pin',
        label: 'PIN'
      }, ...(showBiometric ? [{
        value: 'biometric',
        label: this.props.t('Biometric')
      }] : [])]} />}<Dialog open={s.pinInputMode !== 'none'} label={pinTitle} onClose={this.handlePinCancel} footer={<Button onClick={this.handlePinCancel}>取消</Button>}><p role="status" aria-live="polite">已输入 {s.pinValue.length} / 6 位</p><div className={css.pinGrid}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(digit => <Button key={digit} onClick={() => this.handlePinDigit(String(digit))}>{digit}</Button>)}<Button onClick={this.handlePinDelete}>退格</Button></div></Dialog>{s.prompt && <Dialog open label={s.prompt.title} onClose={() => this.finishPrompt(false)} footer={<><Button onClick={() => this.finishPrompt(false)}>取消</Button><Button variant="solid" tone="accent" onClick={() => {
          if (!s.promptValue) {
            this.setState({
              promptError: '请先填写内容'
            });
            return;
          }
          if (s.prompt?.confirm && s.promptValue !== s.promptRepeat) {
            this.setState({
              promptError: '两次密码不一致，请重试'
            });
            return;
          }
          this.finishPrompt(s.promptValue);
        }}>确认</Button></>}>{s.prompt.kind === 'method' ? <Select label="保护方式" value={s.promptValue} onChange={value => this.setState({
          promptValue: value
        })} options={this.methodOptions} /> : <div className={css.fields}><Field label="密码"><Input autoFocus type="password" autoComplete={s.prompt.confirm ? 'new-password' : 'current-password'} value={s.promptValue} onChange={e => this.setState({
              promptValue: e.currentTarget.value
            })} /></Field>{s.prompt.confirm && <Field label="再次输入密码"><Input type="password" autoComplete="new-password" value={s.promptRepeat} onChange={e => this.setState({
              promptRepeat: e.currentTarget.value
            })} /></Field>}</div>}{s.promptError && <Message error>{s.promptError}</Message>}</Dialog>}</div>;
  }
}
export default MoreSetting;
