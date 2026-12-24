import BookModel from "../../models/Book";
import PluginModel from "../../models/Plugin";
import HtmlBook from "../../models/HtmlBook";
import type { ReaderCenterStopRule } from "../../utils/reader/readerCenterPlaybackBridge";
import type { ReaderCenterVoiceCatalog } from "../../utils/reader/readerCenterVoiceBridge";
import type { ReaderCenterPlayerSettingsPanel } from "../../utils/reader/readerCenterPlayerSettings";

export interface TextToSpeechProps {
  currentBook: BookModel;
  plugins: PluginModel[];
  htmlBook: HtmlBook;
  isReading: boolean;
  isAuthed: boolean;
  readerMode: string;
  speechStartText: string;
  isSpeechAutoStart: boolean;
  handleFetchPlugins: () => void;
  handleSetting: (isShow: boolean) => void;
  handleSettingMode: (settingMode: string) => void;
  handleSpeechStartText: (speechStartText: string) => void;
  handleSpeechAutoStart: (isSpeechAutoStart: boolean) => void;
  isPlayerExpanded?: boolean;
  handlePlayerExpanded?: (isPlayerExpanded: boolean) => void;
  t: (title: string) => string;
}
export interface TextToSpeechState {
  isSupported: boolean;
  isAudioOn: boolean;
  isPaused: boolean;
  currentIndex: number;
  playbackError: string | null;
  isRecovering: boolean;
  stopRule: ReaderCenterStopRule;
  timerNow: number;
  readerCenterVoiceCatalog: ReaderCenterVoiceCatalog | null;
  activeSettingsPanel: ReaderCenterPlayerSettingsPanel;
  voiceLocale: string;
  languageList: string[];
  voiceList: any;
  multiRoleEnabled: boolean;
  multiRoleVoiceType: string;
  multiRoleNarratorVoice: string;
  multiRoleMaleVoice: string;
  multiRoleFemaleVoice: string;
  multiRoleNarratorEngine: string;
  multiRoleMaleEngine: string;
  multiRoleFemaleEngine: string;
  multiRoleChildVoice: string;
  multiRoleChildEngine: string;
}
