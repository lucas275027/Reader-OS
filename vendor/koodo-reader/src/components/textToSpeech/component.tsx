import React from "react";
import { TextToSpeechProps, TextToSpeechState } from "./interface";
import { Trans } from "react-i18next";
import { speedList } from "../../constants/dropdownList";
import {
  ConfigService,
  HighlightUtil,
  KookitConfig,
} from "../../assets/lib/kookit-extra-browser.min";
import {
  checkReachPageEnd,
  getAllVoices,
  getFormatFromAudioPath,
  langToName,
  sleep,
  splitSentences,
} from "../../utils/common";
import { isElectron } from "react-device-detect";
import toast from "react-hot-toast";
import TTSUtil from "../../utils/reader/ttsUtil";
import {
  READER_CENTER_DOUBAO_ENGINE,
  READER_CENTER_DOUBAO_VOICE,
} from "../../utils/reader/readerCenterTtsBridge";
import { splitAudiobookSentences } from "../../utils/reader/audiobookSplitter";
import {
  readerCenterPlaybackBridge,
  type ReaderCenterPlaybackControlAction,
  type ReaderCenterPlaybackEndedReason,
  type ReaderCenterPlaybackLocator,
  type ReaderCenterPlaybackState,
} from "../../utils/reader/readerCenterPlaybackBridge";
import { buildReaderCenterPlaybackLocator } from "../../utils/reader/readerCenterPlaybackLocator";
import {
  buildReaderCenterPlaybackSearchNeedles,
  chooseReaderCenterPlaybackSearchResult,
  isReaderCenterPlaybackAnchorVisible,
  parseReaderCenterPlaybackSearchPosition,
} from "../../utils/reader/readerCenterPlaybackFocus";
import {
  readerCenterVoiceBridge,
  type ReaderCenterVoiceCatalog,
} from "../../utils/reader/readerCenterVoiceBridge";
import {
  createReaderCenterStopRule,
  formatReaderCenterStopRule,
  getReaderCenterStopReason,
  type ReaderCenterStopRuleValue,
} from "../../utils/reader/readerCenterStopRule";
import {
  getReaderCenterStopRuleLabel,
  READER_CENTER_SPEED_PRESETS,
  READER_CENTER_STOP_OPTIONS,
  type ReaderCenterPlayerSettingsPanel,
} from "../../utils/reader/readerCenterPlayerSettings";
import {
  clearTtsHighlight as clearRenditionTtsHighlight,
  findSpeechIndexForClickedText,
  shouldHandleTtsSeekClick,
} from "../../utils/reader/ttsSeek";
import "./textToSpeech.css";
import { fetchUserInfo } from "../../utils/request/user";
import { getSplitSentence } from "../../utils/request/reader";
import { Howl } from "howler";
declare var window: any;
class TextToSpeech extends React.Component<
  TextToSpeechProps,
  TextToSpeechState
> {
  nodeList: {
    text: string;
    voiceName: string;
    voiceEngine: string;
  }[];
  customVoices: any;
  voices: any;
  nativeVoices: any;
  previewPlayer: Howl | null;
  previewAudioPath: string;
  highlightUtil: any;
  ttsSeekDocuments: Document[];
  playbackEpoch: number;
  playbackPosition: Record<string, unknown> | null;
  playbackLocator: ReaderCenterPlaybackLocator | null;
  playbackEndReason: ReaderCenterPlaybackEndedReason;
  stopTimerInterval: ReturnType<typeof setInterval> | null;
  readerCenterVoiceUnsubscribe: (() => void) | null;
  constructor(props: TextToSpeechProps) {
    super(props);
    this.highlightUtil = new HighlightUtil(ConfigService);
    this.state = {
      isSupported: false,
      isAudioOn: false,
      isPaused: false,
      currentIndex: 0,
      playbackError: null,
      isRecovering: false,
      stopRule: { type: "continuous" },
      timerNow: Date.now(),
      readerCenterVoiceCatalog: null,
      activeSettingsPanel: null,
      languageList: [],
      voiceList: {},
      voiceLocale:
        ConfigService.getReaderConfig("voiceLocale") || navigator.language,
      multiRoleEnabled: ConfigService.getAllListConfig(
        "multiRoleVoiceBooks"
      ).includes(props.currentBook?.key),
      multiRoleVoiceType:
        ConfigService.getReaderConfig("multiRoleVoiceType") || "system",
      multiRoleNarratorVoice:
        ConfigService.getReaderConfig("multiRoleNarratorVoice") ||
        ConfigService.getReaderConfig("voiceName"),
      multiRoleMaleVoice:
        ConfigService.getReaderConfig("multiRoleMaleVoice") ||
        ConfigService.getReaderConfig("voiceName"),
      multiRoleFemaleVoice:
        ConfigService.getReaderConfig("multiRoleFemaleVoice") ||
        ConfigService.getReaderConfig("voiceName"),
      multiRoleNarratorEngine:
        ConfigService.getReaderConfig("multiRoleNarratorEngine") ||
        ConfigService.getReaderConfig("voiceEngine"),
      multiRoleMaleEngine:
        ConfigService.getReaderConfig("multiRoleMaleEngine") ||
        ConfigService.getReaderConfig("voiceEngine"),
      multiRoleFemaleEngine:
        ConfigService.getReaderConfig("multiRoleFemaleEngine") ||
        ConfigService.getReaderConfig("voiceEngine"),
      multiRoleChildVoice:
        ConfigService.getReaderConfig("multiRoleChildVoice") ||
        ConfigService.getReaderConfig("voiceName"),
      multiRoleChildEngine:
        ConfigService.getReaderConfig("multiRoleChildEngine") ||
        ConfigService.getReaderConfig("voiceEngine"),
    };
    this.nodeList = [];
    this.voices = [];
    this.customVoices = [];
    this.nativeVoices = [];
    this.previewPlayer = null;
    this.previewAudioPath = "";
    this.ttsSeekDocuments = [];
    this.playbackEpoch = 0;
    this.playbackPosition = null;
    this.playbackLocator = null;
    this.playbackEndReason = "user";
    this.stopTimerInterval = null;
    this.readerCenterVoiceUnsubscribe = null;
  }
  async componentDidMount() {
    if ("speechSynthesis" in window) {
      this.setState({ isSupported: true });
    }
    window.speechSynthesis && window.speechSynthesis.cancel();
    this.setState({ isAudioOn: false });
    this.nodeList = [];
    this.props.htmlBook?.rendition?.on?.(
      "rendered.readercenterttsseek",
      this.handleTtsRendered
    );
    readerCenterPlaybackBridge.setControlHandler(
      this.handleReaderCenterPlaybackControl
    );
    this.readerCenterVoiceUnsubscribe = readerCenterVoiceBridge.subscribe(
      this.handleReaderCenterVoiceCatalog,
      (message) => toast.error(message)
    );
    readerCenterVoiceBridge.requestCatalog();
    this.stopTimerInterval = setInterval(this.handleStopTimerTick, 1_000);
    const setSpeech = () => {
      return new Promise((resolve) => {
        let synth = window.speechSynthesis;
        let id;
        if (synth) {
          id = setInterval(() => {
            if (synth.getVoices().length !== 0) {
              let voices = synth.getVoices();
              resolve(
                voices.map((item) => {
                  item.displayName = item.name;
                  item.locale = item.lang;
                  item.plugin = "system";
                  return item;
                })
              );
              clearInterval(id);
            } else {
              this.setState({ isSupported: false });
            }
          }, 10);
        }
      });
    };
    this.nativeVoices = await setSpeech();
    if (isElectron) {
      this.customVoices = TTSUtil.getVoiceList(this.props.plugins);
      this.voices = [...this.nativeVoices, ...this.customVoices];
    } else {
      this.customVoices = [
        READER_CENTER_DOUBAO_VOICE,
        ...getAllVoices(
          this.props.plugins.filter(
            (item) => item.key === "official-ai-voice-plugin"
          )
        ),
      ];
      this.voices = [...this.nativeVoices, ...this.customVoices];
    }
    this.handleVoiceLocaleList();
    if (
      this.voices.length === 0 &&
      getAllVoices(this.props.plugins).length === 0
    ) {
      return;
    }
    if (this.voices.length > 0) {
      let voiceName = ConfigService.getReaderConfig("voiceName");
      let voiceEngine = ConfigService.getReaderConfig("voiceEngine");
      let voiceIndex = parseInt(ConfigService.getReaderConfig("voiceIndex"));

      if (
        !voiceName &&
        ConfigService.getReaderConfig("voiceIndex") &&
        !isNaN(voiceIndex)
      ) {
        ConfigService.setReaderConfig(
          "voiceName",
          this.voices[voiceIndex]
            ? this.voices[voiceIndex].name
            : this.voices[0].name
        );
      }
      if (!voiceEngine && voiceName) {
        let voice = this.voices.find((item) => item.name === voiceName);
        if (voice && voice.plugin) {
          ConfigService.setReaderConfig("voiceEngine", voice.plugin);
        } else {
          ConfigService.setReaderConfig("voiceEngine", "system");
        }
      }
      if (!voiceName && !voiceEngine && this.voices.length > 0) {
        ConfigService.setReaderConfig("voiceName", this.voices[0].name);
        ConfigService.setReaderConfig(
          "voiceEngine",
          this.voices[0].plugin || "system"
        );
      }
    }
    if (this.props.isSpeechAutoStart) {
      this.handleSpeechAutoStartRequest();
    }
  }
  UNSAFE_componentWillReceiveProps(
    nextProps: Readonly<TextToSpeechProps>,
    nextContext: any
  ): void {
    //plugin更新后重新获取语音列表
    if (nextProps.plugins !== this.props.plugins) {
      this.customVoices = TTSUtil.getVoiceList(nextProps.plugins);
      this.voices = [...this.nativeVoices, ...this.customVoices];
      this.handleVoiceLocaleList();
    }
    if (nextProps.currentBook?.key !== this.props.currentBook?.key) {
      this.setState({
        multiRoleEnabled: ConfigService.getAllListConfig(
          "multiRoleVoiceBooks"
        ).includes(nextProps.currentBook?.key),
      });
    }
  }
  componentWillUnmount() {
    if (this.stopTimerInterval) {
      clearInterval(this.stopTimerInterval);
      this.stopTimerInterval = null;
    }
    readerCenterPlaybackBridge.setControlHandler(null);
    readerCenterPlaybackBridge.dispose();
    this.readerCenterVoiceUnsubscribe?.();
    this.readerCenterVoiceUnsubscribe = null;
    readerCenterVoiceBridge.dispose();
    this.stopPreviewAudio();
    this.unbindTtsSeekEvents();
    this.props.htmlBook?.rendition?.off?.(".readercenterttsseek");
    this.clearTtsHighlight();
  }
  componentDidUpdate(
    prevProps: Readonly<TextToSpeechProps>,
    prevState: Readonly<TextToSpeechState>
  ) {
    if (this.props.isSpeechAutoStart && !prevProps.isSpeechAutoStart) {
      this.handleSpeechAutoStartRequest();
    }
    if (this.state.isAudioOn && !prevState.isAudioOn) {
      this.bindTtsSeekEvents();
      this.publishReaderCenterPlaybackState(this.getReaderCenterPlaybackState());
    } else if (!this.state.isAudioOn && prevState.isAudioOn) {
      this.unbindTtsSeekEvents();
      readerCenterPlaybackBridge.end(this.playbackEndReason);
      this.playbackEndReason = "user";
    } else if (
      this.state.isAudioOn &&
      (this.state.isPaused !== prevState.isPaused ||
        this.state.playbackError !== prevState.playbackError ||
        this.state.isRecovering !== prevState.isRecovering)
    ) {
      this.publishReaderCenterPlaybackState(this.getReaderCenterPlaybackState());
    }
  }
  getReaderCenterPlaybackMetadata = () => {
    const voiceName = ConfigService.getReaderConfig("voiceName") || "";
    const voiceEngine = ConfigService.getReaderConfig("voiceEngine") || "system";
    const voice = this.getVoiceByNameAndEngine(voiceName, voiceEngine);
    const voiceLabel =
      voiceEngine === READER_CENTER_DOUBAO_ENGINE
        ? this.state.readerCenterVoiceCatalog?.selectedVoiceLabel ||
          READER_CENTER_DOUBAO_VOICE.displayName
        : voice?.displayName || voice?.name || voiceName || "系统语音";
    return {
      bookKey: this.props.currentBook?.key || "",
      bookTitle: this.props.currentBook?.name || "",
      chapterTitle: this.playbackLocator?.chapterTitle || "",
      locator: this.playbackLocator,
      voiceLabel,
      speed: parseFloat(ConfigService.getReaderConfig("voiceSpeed")) || 1,
      stopRule: this.state.stopRule,
    };
  };
  publishReaderCenterPlaybackState = (state: ReaderCenterPlaybackState) => {
    readerCenterPlaybackBridge.publish(
      state,
      this.getReaderCenterPlaybackMetadata()
    );
  };
  getReaderCenterPlaybackState = (): ReaderCenterPlaybackState => {
    if (this.state.playbackError) return "error";
    if (this.state.isRecovering) return "recovering";
    return this.state.isPaused ? "paused" : "playing";
  };
  handleReaderCenterPlaybackError = (message?: string) => {
    const index = this.state.currentIndex;
    const node = this.nodeList[index];
    TTSUtil.prepareAudioRecovery(
      index,
      node?.voiceEngine === READER_CENTER_DOUBAO_ENGINE
    );
    this.setState({
      isAudioOn: true,
      isPaused: true,
      isRecovering: false,
      playbackError: message || "音频加载失败",
    });
    toast.error("音频加载失败，已暂停，可重试");
  };
  retryReaderCenterPlayback = () => {
    if (!this.state.isAudioOn || !this.state.playbackError) return;
    const index = this.state.currentIndex;
    const node = this.nodeList[index];
    if (!node) return;
    const epoch = ++this.playbackEpoch;
    this.setState(
      { playbackError: null, isRecovering: true, isPaused: false },
      () => {
        if (node.voiceEngine !== "system") {
          void this.handleCustomRead(index, epoch);
        } else {
          void this.handleSystemRead(index, epoch);
        }
      }
    );
  };
  markReaderCenterPlaybackRecovered = () => {
    if (!this.state.isRecovering && !this.state.playbackError) return;
    this.setState({ isRecovering: false, playbackError: null });
  };
  handleStopTimerTick = () => {
    const now = Date.now();
    this.setState({ timerNow: now });
    const reason = getReaderCenterStopReason(this.state.stopRule, {
      now,
      isPageEnd: false,
      isChapterEnd: false,
    });
    if (reason === "timer" && this.state.isAudioOn && this.state.isPaused) {
      void this.handleStop("timer");
    }
  };
  handleStopRuleChange = (value: ReaderCenterStopRuleValue) => {
    const now = Date.now();
    const stopRule = createReaderCenterStopRule(value, now);
    this.setState({ stopRule, timerNow: now }, () => {
      if (this.state.isAudioOn) {
        this.publishReaderCenterPlaybackState(
          this.getReaderCenterPlaybackState()
        );
      }
    });
  };
  toggleReaderCenterSettingsPanel = (panel: Exclude<ReaderCenterPlayerSettingsPanel, null>) => {
    this.setState({
      activeSettingsPanel:
        this.state.activeSettingsPanel === panel ? null : panel,
    });
  };
  closeReaderCenterSettingsPanel = () => {
    this.setState({ activeSettingsPanel: null });
  };
  getReaderCenterVoiceLabel = () => {
    const engine = ConfigService.getReaderConfig("voiceEngine") || "system";
    const name = ConfigService.getReaderConfig("voiceName") || "";
    if (engine === READER_CENTER_DOUBAO_ENGINE) {
      return (
        this.state.readerCenterVoiceCatalog?.selectedVoiceLabel ||
        READER_CENTER_DOUBAO_VOICE.displayName
      );
    }
    const voice = this.nativeVoices.find((item: any) => item.name === name);
    return voice?.displayName || voice?.name || name || "本机语音";
  };
  getReaderCenterSpeedLabel = () => {
    const value = ConfigService.getReaderConfig("voiceSpeed") || "1";
    const preset = READER_CENTER_SPEED_PRESETS.find((item) => item.value === value);
    return preset?.label || `${value}×`;
  };
  handleReaderCenterSpeedChange = (value: string) => {
    ConfigService.setReaderConfig("voiceSpeed", value);
    if (this.state.isAudioOn) {
      toast(this.props.t("Take effect in a while"));
      this.publishReaderCenterPlaybackState(this.getReaderCenterPlaybackState());
    }
    this.closeReaderCenterSettingsPanel();
    this.forceUpdate();
  };

  getStopRuleSelectValue = (): ReaderCenterStopRuleValue => {
    const rule = this.state.stopRule;
    if (rule.type === "timer") return `timer-${rule.minutes}` as ReaderCenterStopRuleValue;
    return rule.type;
  };
  getStopReasonForBoundary = (isPageEnd: boolean, isChapterEnd: boolean) =>
    getReaderCenterStopReason(this.state.stopRule, {
      now: Date.now(),
      isPageEnd,
      isChapterEnd,
    });
  updateReaderCenterPlaybackLocator = async (index: number) => {
    const node = this.nodeList[index];
    if (!node) return;
    const rendition = this.props.htmlBook?.rendition;
    const rawPosition = rendition?.getPosition?.();
    let visibleTexts: string[] = [];
    try {
      visibleTexts = (await rendition?.visibleText?.()) || [];
    } catch {
      visibleTexts = [];
    }
    const anchorIsVisible = isReaderCenterPlaybackAnchorVisible(
      node.text,
      visibleTexts
    );
    if (anchorIsVisible && rawPosition && typeof rawPosition === "object") {
      try {
        this.playbackPosition = JSON.parse(JSON.stringify(rawPosition));
      } catch {
        this.playbackPosition = rawPosition as Record<string, unknown>;
      }
    }
    let progress: { currentPage?: unknown } | null = null;
    if (anchorIsVisible) {
      try {
        progress = (await rendition?.getProgress?.()) || null;
      } catch {
        progress = null;
      }
    } else if (this.playbackLocator?.logicalPage) {
      progress = { currentPage: this.playbackLocator.logicalPage };
    }
    this.playbackLocator = buildReaderCenterPlaybackLocator({
      bookKey: this.props.currentBook?.key || "",
      position: anchorIsVisible
        ? rawPosition && typeof rawPosition === "object"
          ? (rawPosition as Record<string, unknown>)
          : this.playbackPosition
        : this.playbackPosition,
      progress,
      route:
        typeof window?.location?.hash === "string" ? window.location.hash : null,
      segmentIndex: index,
      segmentCount: this.nodeList.length,
      text: node.text,
    });
    this.publishReaderCenterPlaybackState(
      this.getReaderCenterPlaybackState()
    );
  };
  focusReaderCenterPlayback = async () => {
    const rendition = this.props.htmlBook?.rendition;
    const locator = this.playbackLocator;
    let position: Record<string, unknown> | null = null;
    try {
      if (locator?.textAnchor && rendition?.doSearch) {
        const needles = buildReaderCenterPlaybackSearchNeedles(locator.textAnchor);
        for (const needle of needles) {
          const results = await rendition.doSearch(needle);
          const match = chooseReaderCenterPlaybackSearchResult(results, locator);
          position = parseReaderCenterPlaybackSearchPosition(match);
          if (position) break;
        }
      }
      if (!position) position = this.playbackPosition;
      if (!position) return;
      this.playbackPosition = position;
      await rendition?.goToPosition?.(JSON.stringify(position));
      const node = this.nodeList[this.state.currentIndex];
      const textAnchor = node?.text || locator?.textAnchor;
      if (textAnchor) {
        const style = this.highlightUtil.buildTtsHighlightStyle(
          this.props.currentBook.format === "PDF" &&
            !ConfigService.getAllListConfig("convertPDFBooks").includes(
              this.props.currentBook.key
            ),
          ConfigService.getReaderConfig("textOrientation") === "vertical"
        );
        rendition?.highlightAudioNode?.(textAnchor, style);
      }
    } catch (error) {
      console.error("Unable to focus Reader Center playback", error);
    }
  };
  handleReaderCenterPlaybackControl = (
    action: ReaderCenterPlaybackControlAction
  ) => {
    if (action === "pause") {
      if (this.state.isAudioOn && !this.state.isPaused) void this.handlePauseAudio();
      return;
    }
    if (action === "resume") {
      if (this.state.isAudioOn && this.state.playbackError) {
        this.retryReaderCenterPlayback();
      } else if (this.state.isAudioOn && this.state.isPaused) {
        this.handlePauseResume();
      }
      return;
    }
    if (action === "stop") {
      if (this.state.isAudioOn) void this.handleStop();
      return;
    }
    if (action === "previous") {
      void this.handlePrevSentence();
      return;
    }
    if (action === "next") {
      void this.handleNextSentence();
      return;
    }
    if (action === "focus-playback") {
      void this.focusReaderCenterPlayback();
    }
  };
  handleTtsRendered = () => {
    if (this.state.isAudioOn) {
      this.bindTtsSeekEvents();
    }
  };
  clearTtsHighlight = () => {
    clearRenditionTtsHighlight(this.props.htmlBook?.rendition);
  };
  unbindTtsSeekEvents = () => {
    for (const doc of this.ttsSeekDocuments) {
      doc.removeEventListener("click", this.handleTtsSeekClick, true);
    }
    this.ttsSeekDocuments = [];
  };
  bindTtsSeekEvents = () => {
    this.unbindTtsSeekEvents();
    const rendition = this.props.htmlBook?.rendition;
    const docs = rendition?.getAllDocuments?.() ||
      [rendition?.getDocument?.()].filter(Boolean);
    this.ttsSeekDocuments = docs.filter(Boolean);
    for (const doc of this.ttsSeekDocuments) {
      doc.addEventListener("click", this.handleTtsSeekClick, true);
    }
  };
  getTtsSeekBlock = (target: Element | null) => {
    if (!target) return null;
    const semanticBlock = target.closest(
      "p,li,blockquote,h1,h2,h3,h4,h5,h6,td,th,pre,figcaption"
    );
    return semanticBlock || target.closest("div");
  };
  getClickedPrefixText = (event: MouseEvent, block: Element) => {
    const doc = block.ownerDocument;
    const anyDoc = doc as any;
    let node: Node | null = null;
    let offset = 0;
    const rangeAtPoint = anyDoc.caretRangeFromPoint?.(
      event.clientX,
      event.clientY
    );
    if (rangeAtPoint) {
      node = rangeAtPoint.startContainer;
      offset = rangeAtPoint.startOffset;
    } else {
      const position = anyDoc.caretPositionFromPoint?.(
        event.clientX,
        event.clientY
      );
      if (position) {
        node = position.offsetNode;
        offset = position.offset;
      }
    }
    if (!node) return "";
    const ownerElement =
      node.nodeType === 1 ? (node as Element) : node.parentElement;
    if (!ownerElement || !block.contains(ownerElement)) return "";
    try {
      const prefixRange = doc.createRange();
      prefixRange.selectNodeContents(block);
      prefixRange.setEnd(node, offset);
      return prefixRange.toString();
    } catch {
      return "";
    }
  };
  isInteractiveTtsTarget = (target: Element | null) => {
    if (!target) return false;
    return Boolean(
      target.closest(
        'a,button,input,textarea,select,option,label,img,svg,video,audio,canvas,[contenteditable="true"],[role="button"]'
      )
    );
  };
  handleTtsSeekClick = async (event: MouseEvent) => {
    const rawTarget = event.target as any;
    const target: Element | null =
      rawTarget?.nodeType === 1 && typeof rawTarget.closest === "function"
        ? (rawTarget as Element)
        : rawTarget?.parentElement || null;
    const doc = target?.ownerDocument;
    const hasSelection = Boolean(
      doc?.defaultView?.getSelection?.()?.toString().trim()
    );
    if (
      !shouldHandleTtsSeekClick({
        isAudioOn: this.state.isAudioOn,
        button: event.button,
        hasSelection,
        isInteractiveTarget: this.isInteractiveTtsTarget(target),
      })
    ) {
      return;
    }
    const block = this.getTtsSeekBlock(target);
    const blockText = block?.textContent || "";
    if (!block || !blockText.trim() || this.nodeList.length === 0) return;
    const clickedPrefixText = this.getClickedPrefixText(event, block);
    const index = findSpeechIndexForClickedText(
      blockText,
      clickedPrefixText,
      this.nodeList.map((node) => node.text),
      this.state.currentIndex
    );
    if (index < 0) return;
    await this.restartSpeechAtIndex(index);
  };
  restartSpeechAtIndex = async (index: number) => {
    const node = this.nodeList[index];
    if (!node || !this.state.isAudioOn) return;
    this.playbackEpoch += 1;
    const epoch = this.playbackEpoch;
    window.speechSynthesis && window.speechSynthesis.cancel();
    const player = TTSUtil.getPlayer();
    if (player?.stop) player.stop();
    await TTSUtil.clearAudioPaths();
    TTSUtil.setAudioPaths();
    TTSUtil.pausedMidSentence = false;
    this.clearTtsHighlight();
    this.setState(
      { currentIndex: index, isPaused: false, isAudioOn: true },
      () => {
        if (node.voiceEngine !== "system") {
          this.handleCustomRead(index, epoch);
        } else {
          this.handleSystemRead(index, epoch);
        }
      }
    );
  };
  clearSpeechStartState = () => {
    if (this.props.speechStartText) {
      this.props.handleSpeechStartText("");
    }
    if (this.props.isSpeechAutoStart) {
      this.props.handleSpeechAutoStart(false);
    }
  };
  splitTextForCurrentVoice = (text: string) => {
    const voiceEngine = ConfigService.getReaderConfig("voiceEngine");
    if (
      voiceEngine === READER_CENTER_DOUBAO_ENGINE &&
      !this.state.multiRoleEnabled
    ) {
      return splitAudiobookSentences(text);
    }
    return splitSentences(text);
  };
  getSpeechStartIndex = (nodeTextList: string[]) => {
    const speechStartText = this.props.speechStartText;

    if (!speechStartText) return -1;

    return nodeTextList.findIndex((item) => {
      return item.includes(speechStartText) || speechStartText.includes(item);
    });
  };
  handleSpeechAutoStartRequest = async () => {
    if (this.state.isAudioOn) {
      await this.handleStop();
    }
    this.handleStartAudio();
  };
  handleMultiRoleToggle = (enabled: boolean) => {
    if (enabled) {
      if (!this.props.isAuthed) {
        toast(this.props.t("Please upgrade to Pro to use this feature"));
        this.props.handleSetting(true);
        this.props.handleSettingMode("account");
        return;
      }
      ConfigService.setListConfig(
        this.props.currentBook.key,
        "multiRoleVoiceBooks"
      );
    } else {
      ConfigService.deleteListConfig(
        this.props.currentBook.key,
        "multiRoleVoiceBooks"
      );
    }
    this.setState({ multiRoleEnabled: enabled });
  };
  stopPreviewAudio = () => {
    window.speechSynthesis && window.speechSynthesis.cancel();
    if (this.previewPlayer) {
      this.previewPlayer.stop();
      this.previewPlayer.unload();
      this.previewPlayer = null;
    }
    if (this.previewAudioPath) {
      TTSUtil.releaseAudioPath(this.previewAudioPath);
      this.previewAudioPath = "";
    }
  };
  getPreviewText = (voice: any) => {
    const voiceCode =
      voice?.locale ||
      voice?.lang ||
      voice?.language ||
      this.state.voiceLocale ||
      navigator.language ||
      "en";
    const normalizedCode = voiceCode.toLowerCase().split("-")[0];
    const speech =
      KookitConfig.SpeechList.find((item) => item.code === normalizedCode) ||
      KookitConfig.SpeechList[0];
    return speech.example;
  };
  getVoiceByNameAndEngine = (voiceName: string, voiceEngine: string) => {
    return this.voices.find(
      (item: any) => item.name === voiceName && item.plugin === voiceEngine
    );
  };
  handlePreviewVoice = async (voiceName: string, voiceEngine: string) => {
    if (!voiceName) {
      toast(this.props.t("Please select"));
      return;
    }
    const engine = voiceEngine || "system";
    const voice = this.getVoiceByNameAndEngine(voiceName, engine);
    if (!voice) {
      toast.error(this.props.t("Audio loading failed, stopped playback"));
      return;
    }
    const previewText = this.getPreviewText(voice);
    const speed = parseFloat(ConfigService.getReaderConfig("voiceSpeed")) || 1;

    this.stopPreviewAudio();

    if (engine === "system") {
      const msg = new SpeechSynthesisUtterance();
      msg.text = previewText;
      msg.voice =
        this.nativeVoices.find((item: any) => item.name === voiceName) ||
        this.nativeVoices[0];
      msg.rate = speed;
      msg.onerror = () => {
        toast.error(this.props.t("Audio loading failed, stopped playback"));
      };
      window.speechSynthesis && window.speechSynthesis.speak(msg);
      return;
    }

    if (engine === READER_CENTER_DOUBAO_ENGINE) {
      const audioPath = await TTSUtil.getAudioPath(
        previewText,
        speed * 100 - 100,
        engine,
        undefined,
        READER_CENTER_DOUBAO_VOICE,
        true
      );
      if (!audioPath) {
        toast.error(this.props.t("Audio loading failed, stopped playback"));
        return;
      }
      this.previewAudioPath = audioPath;
      this.previewPlayer = new Howl({
        src: [audioPath],
        format: ["mp3"],
        onloaderror: () => {
          toast.error(this.props.t("Audio loading failed, stopped playback"));
        },
      });
      this.previewPlayer.play();
      return;
    }

    if (engine === "official-ai-voice-plugin") {
      if (!this.props.isAuthed) {
        toast(this.props.t("Please upgrade to Pro to use this feature"));
        return;
      }
      await fetchUserInfo();
    }

    const plugin = this.props.plugins.find((item) => item.key === engine);
    if (!plugin) {
      toast.error(this.props.t("Audio loading failed, stopped playback"));
      return;
    }
    const pluginVoice = (plugin.voiceList as any[]).find(
      (item) => item.name === voiceName
    );
    if (!pluginVoice) {
      toast.error(this.props.t("Audio loading failed, stopped playback"));
      return;
    }
    const audioPath = await TTSUtil.getAudioPath(
      previewText,
      speed * 100 - 100,
      engine,
      plugin,
      pluginVoice,
      true
    );
    if (!audioPath) {
      toast.error(this.props.t("Audio loading failed, stopped playback"));
      return;
    }
    this.previewPlayer = new Howl({
      src: [audioPath],
      format: [getFormatFromAudioPath(audioPath)],
      onloaderror: () => {
        toast.error(this.props.t("Audio loading failed, stopped playback"));
      },
    });
    this.previewPlayer.play();
  };
  renderVoicePreviewLabel = (
    label: string,
    voiceName: string,
    voiceEngine: string
  ) => {
    return (
      <span className="tts-preview-label">
        <Trans>{label}</Trans>
        <span
          className="tts-preview-btn"
          title={this.props.t("Test")}
          onClick={() => this.handlePreviewVoice(voiceName, voiceEngine)}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M3 10v4h3l4 4V6L6 10H3zm11.5 2a3.5 3.5 0 0 0-2-3.15v6.29A3.5 3.5 0 0 0 14.5 12zm0-7.5v2.06A7.003 7.003 0 0 1 19 12a7.003 7.003 0 0 1-4.5 5.44v2.06c3.45-.9 6-4.03 6-7.5s-2.55-6.6-6-7.5z" />
          </svg>
        </span>
      </span>
    );
  };

  getVoicesByType = (voiceType: string) => {
    const locale = this.state.voiceLocale;
    const voiceList = this.state.voiceList[locale] || this.voices;

    if (voiceType === "system") {
      return voiceList.filter((item: any) => item.plugin === "system");
    } else if (voiceType === "official-ai-voice-plugin") {
      return voiceList.filter(
        (item: any) => item.plugin === "official-ai-voice-plugin"
      );
    } else if (voiceType === "custom") {
      return voiceList.filter(
        (item: any) =>
          item.plugin &&
          item.plugin !== "system" &&
          item.plugin !== "official-ai-voice-plugin"
      );
    }
    return voiceList;
  };
  handleStartAudio = async () => {
    const voiceEngine = ConfigService.getReaderConfig("voiceEngine");
    if (
      this.props.isAuthed &&
      voiceEngine !== "system" &&
      voiceEngine !== READER_CENTER_DOUBAO_ENGINE
    ) {
      toast.loading(this.props.t("Loading audio, please wait..."), {
        id: "tts-load",
      });
      await fetchUserInfo();
    }
    if (
      voiceEngine === "official-ai-voice-plugin" &&
      !this.props.isAuthed
    ) {
      ConfigService.setReaderConfig("voiceEngine", "system");
    }
    this.handleStartSpeech();
  };
  handlePauseAudio = async () => {
    if (window.speechSynthesis) {
      if (window.speechSynthesis.speaking) {
        // 在句子中途暂停，保留 utterance 状态以便从暂停位置恢复
        window.speechSynthesis.pause();
      } else {
        window.speechSynthesis.cancel();
      }
    }
    await TTSUtil.pauseAudio();
    this.setState({ isPaused: true });
  };
  handleStop = async (reason: ReaderCenterPlaybackEndedReason = "user") => {
    this.playbackEndReason = reason;
    this.playbackEpoch += 1;
    window.speechSynthesis && window.speechSynthesis.cancel();
    await TTSUtil.stopAudio();
    this.clearTtsHighlight();
    this.setState({
      isAudioOn: false,
      isPaused: false,
      currentIndex: 0,
      playbackError: null,
      isRecovering: false,
    });
    this.nodeList = [];
    this.playbackPosition = null;
    this.playbackLocator = null;
  };
  handlePauseResume = () => {
    const currentNode = this.nodeList[this.state.currentIndex];
    if (!currentNode) return;

    this.setState({ isPaused: false }, () => {
      if (currentNode.voiceEngine !== "system") {
        // 尝试从自定义音频暂停位置恢复，失败则从句首重新播放
        const resumed = TTSUtil.resumeAudio();
        if (!resumed) {
          this.handleCustomRead(this.state.currentIndex);
        }
      } else {
        // 若 Web Speech API 处于暂停状态则从暂停位置恢复，否则从句首重新朗读
        if (window.speechSynthesis && window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        } else {
          this.handleSystemRead(this.state.currentIndex);
        }
      }
    });
  };
  handlePrevSentence = async () => {
    if (!this.state.isAudioOn || this.nodeList.length === 0) return;
    let prevIndex = Math.max(0, this.state.currentIndex - 1);
    window.speechSynthesis && window.speechSynthesis.cancel();
    await TTSUtil.pauseAudio();
    TTSUtil.pausedMidSentence = false; // 跳转句子时不从暂停位置恢复
    this.setState({ currentIndex: prevIndex, isPaused: false }, () => {
      if (this.nodeList[prevIndex].voiceEngine !== "system") {
        this.handleCustomRead(prevIndex);
      } else {
        this.handleSystemRead(prevIndex);
      }
    });
  };
  handleNextSentence = async () => {
    if (!this.state.isAudioOn || this.nodeList.length === 0) return;
    let nextIndex = this.state.currentIndex + 1;
    window.speechSynthesis && window.speechSynthesis.cancel();
    await TTSUtil.pauseAudio();
    TTSUtil.pausedMidSentence = false; // 跳转句子时不从暂停位置恢复
    if (nextIndex >= this.nodeList.length) {
      // Move to next page
      this.setState({ currentIndex: 0, isPaused: false }, async () => {
        this.nodeList = [];
        await this.handleAudio();
      });
    } else {
      this.setState({ currentIndex: nextIndex, isPaused: false }, () => {
        if (this.nodeList[nextIndex].voiceEngine !== "system") {
          this.handleCustomRead(nextIndex);
        } else {
          this.handleSystemRead(nextIndex);
        }
      });
    }
  };
  handleVoiceSwitch = async (
    newVoiceName: string,
    newVoiceEngine: string,
    previousEngine: string
  ) => {
    if (!this.state.isAudioOn || this.nodeList.length === 0) return;

    const currentIndex = this.state.currentIndex;

    // 鉴权检查（AI 语音）
    if (newVoiceEngine === "official-ai-voice-plugin" && !this.props.isAuthed) {
      toast(this.props.t("Please upgrade to Pro to use this feature"));
      return;
    }

    // 停止系统语音
    window.speechSynthesis && window.speechSynthesis.cancel();

    // 停止自定义音频播放器
    const player = TTSUtil.getPlayer();
    if (player && player.stop) {
      player.stop();
    }
    TTSUtil.isPaused = true;
    TTSUtil.pausedMidSentence = false;

    // 若之前是 AI 语音，清除已生成的音频文件
    if (previousEngine === "official-ai-voice-plugin") {
      await TTSUtil.clearAudioPaths();
    }
    // 重置内存中的音频路径缓存（适用于所有引擎切换）
    TTSUtil.setAudioPaths();

    // AI 语音需要刷新用户信息
    if (
      this.props.isAuthed &&
      newVoiceEngine !== "system" &&
      newVoiceEngine !== READER_CENTER_DOUBAO_ENGINE
    ) {
      toast.loading(this.props.t("Loading audio, please wait..."), {
        id: "tts-load",
      });
      await fetchUserInfo();
    }

    // 非多角色模式下，将 nodeList 所有节点更新为新语音
    if (!this.state.multiRoleEnabled) {
      this.nodeList = this.nodeList.map((node) => ({
        ...node,
        voiceName: newVoiceName,
        voiceEngine: newVoiceEngine,
      }));
    }

    // 先将 isPaused 置 true 终止旧循环，再置 false 从当前句子重新播放
    this.setState({ isPaused: true }, () => {
      this.setState({ isPaused: false }, () => {
        if (newVoiceEngine !== "system") {
          this.handleCustomRead(currentIndex);
        } else {
          this.handleSystemRead(currentIndex);
        }
      });
    });
  };
  handleStartSpeech = () => {
    TTSUtil.setAudioPaths();
    this.playbackEpoch += 1;
    const epoch = this.playbackEpoch;
    this.setState({ isAudioOn: true, isPaused: false, currentIndex: 0 }, () => {
      this.handleAudio(epoch);
    });
  };
  handleAudio = async (epoch = this.playbackEpoch) => {
    this.nodeList = await this.handleGetText();
    if (epoch !== this.playbackEpoch) return;
    if (this.nodeList.length === 0) {
      return;
    }
    if (this.nodeList[0].voiceEngine !== "system") {
      toast.loading(this.props.t("Loading audio, please wait..."), {
        id: "tts-load",
      });

      await this.handleCustomRead(0, epoch);
    } else {
      await this.handleSystemRead(0, epoch);
    }
  };
  handleGetText = async () => {
    if ((ConfigService.getReaderConfig("animation") || "none") !== "none") {
      await sleep(1000);
    }
    let nodeList = [];
    let nodeTextList = (await this.props.htmlBook.rendition.audioText()).filter(
      (item: string) => item && item.trim()
    );
    let rawNodeList: string[][] = [];
    if (
      this.props.currentBook.format === "PDF" &&
      !ConfigService.getAllListConfig("convertPDFBooks").includes(
        this.props.currentBook.key
      )
    ) {
    } else {
      rawNodeList = nodeTextList.map((text) => {
        return this.splitTextForCurrentVoice(text);
      });

      nodeTextList = rawNodeList.flat();
    }
    const speechStartIndex = this.getSpeechStartIndex(nodeTextList);
    if (speechStartIndex > -1) {
      nodeTextList = nodeTextList.slice(speechStartIndex);
    }
    this.clearSpeechStartState();
    if (!this.state.multiRoleEnabled || !this.props.isAuthed) {
      nodeList = nodeTextList.map((text: string) => {
        return {
          text,
          voiceName: ConfigService.getReaderConfig("voiceName"),
          voiceEngine: ConfigService.getReaderConfig("voiceEngine"),
        };
      });
    } else {
      toast.loading(this.props.t("Analyzing roles, please wait..."), {
        id: "tts-load",
      });
      if (nodeTextList.join("").length > 50000) {
        toast.error(this.props.t("The text is too long to analyze"), {
          id: "tts-load",
        });
        this.setState({ isAudioOn: false });
        return [];
      }
      let splitTextList = rawNodeList.flatMap((texts, index) =>
        texts.map((text) => ({ text, index: index }))
      );
      let res = await getSplitSentence(splitTextList);
      toast.dismiss("tts-load");

      let narratorVoice = this.state.multiRoleNarratorVoice;
      let narratorEngine = this.state.multiRoleNarratorEngine;
      let maleVoice = this.state.multiRoleMaleVoice;
      let maleEngine = this.state.multiRoleMaleEngine;
      let femaleVoice = this.state.multiRoleFemaleVoice;
      let femaleEngine = this.state.multiRoleFemaleEngine;
      let childVoice = this.state.multiRoleChildVoice;
      let childEngine = this.state.multiRoleChildEngine;
      if (res && res.data && res.data.sentences) {
        nodeList = res.data.sentences.map((item: any) => {
          let voiceName = narratorVoice;
          let voiceEngine = narratorEngine;
          if (item.role === "male") {
            voiceName = maleVoice || narratorVoice;
            voiceEngine = maleEngine || narratorEngine;
          } else if (item.role === "female") {
            voiceName = femaleVoice || narratorVoice;
            voiceEngine = femaleEngine || narratorEngine;
          } else if (item.role === "child") {
            voiceName = childVoice || narratorVoice;
            voiceEngine = childEngine || narratorEngine;
          }
          return {
            text: item.text,
            voiceName,
            voiceEngine,
          };
        });
      } else {
        toast.error(this.props.t("Analysis failed"));
        this.setState({ isAudioOn: false });
        return [];
      }
    }

    if (nodeList.length === 0) {
      if (
        this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        )
      ) {
        let currentPosition = this.props.htmlBook.rendition.getPosition();
        await this.props.htmlBook.rendition.goToChapterIndex(
          parseInt(currentPosition.chapterDocIndex) +
            (this.props.readerMode === "double" ? 2 : 1)
        );
      } else {
        await this.props.htmlBook.rendition.next();
      }

      nodeList = await this.handleGetText();
    }
    return nodeList;
  };
  async handleCustomRead(nodeIndex: number, epoch = this.playbackEpoch) {
    if (epoch !== this.playbackEpoch) return;
    let speed = parseFloat(ConfigService.getReaderConfig("voiceSpeed")) || 1;
    if (!this.state.isAudioOn) {
      TTSUtil.setAudioPaths();
    }

    for (let index = nodeIndex; index < this.nodeList.length; index++) {
      if (
        epoch !== this.playbackEpoch ||
        this.state.isPaused ||
        !this.state.isAudioOn
      )
        return;
      this.setState({ currentIndex: index });
      void this.updateReaderCenterPlaybackLocator(index);
      let node = this.nodeList[index];
      let style = this.highlightUtil.buildTtsHighlightStyle(
        this.props.currentBook.format === "PDF" &&
          !ConfigService.getAllListConfig("convertPDFBooks").includes(
            this.props.currentBook.key
          ),
        ConfigService.getReaderConfig("textOrientation") === "vertical"
      );
      this.props.htmlBook.rendition.highlightAudioNode(node.text, style);
      const isDoubaoVoice =
        node.voiceEngine === READER_CENTER_DOUBAO_ENGINE;
      if (index === nodeIndex) {
        let result = await TTSUtil.cacheAudio(
          index,
          speed * 100 - 100,
          this.props.plugins,
          this.nodeList,
          isDoubaoVoice ? 1 : 10,
          true,
          node.voiceEngine === "official-ai-voice-plugin"
        );
        if (epoch !== this.playbackEpoch) return;
        toast.dismiss("tts-load");
        if (result === "error") {
          this.handleReaderCenterPlaybackError();
          return;
        }
        this.markReaderCenterPlaybackRecovered();
      }
      if (this.nodeList[index].voiceEngine === "system") {
        await this.handleSystemRead(index, epoch);
        break;
      }

      TTSUtil.cacheAudio(
        index + 1,
        speed * 100 - 100,
        this.props.plugins,
        this.nodeList,
        isDoubaoVoice ? 4 : 20,
        false,
        node.voiceEngine === "official-ai-voice-plugin"
      );
      let res = await this.handleSpeech(index);
      if (epoch !== this.playbackEpoch) return;
      if (res === "error") {
        this.handleReaderCenterPlaybackError();
        return;
      }
      if (this.state.isPaused || !this.state.isAudioOn) return;
      let visibleTextList = await this.props.htmlBook.rendition.visibleText();
      let lastVisibleTextList = visibleTextList;
      if (
        this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        )
      ) {
      } else {
        let rawNodeList = visibleTextList.map((text) => {
          return this.splitTextForCurrentVoice(text);
        });

        lastVisibleTextList = rawNodeList.flat();
      }
      let isReachPageEnd = checkReachPageEnd(
        index,
        this.nodeList,
        lastVisibleTextList,
        this.props.currentBook
      );
      if (index === this.nodeList.length - 1) {
        isReachPageEnd = true;
      }
      const stopReason = this.getStopReasonForBoundary(
        isReachPageEnd,
        isReachPageEnd && index === this.nodeList.length - 1
      );
      if (stopReason) {
        await this.handleStop(stopReason);
        return;
      }

      if (isReachPageEnd) {
        if (
          this.props.currentBook.format === "PDF" &&
          !ConfigService.getAllListConfig("convertPDFBooks").includes(
            this.props.currentBook.key
          )
        ) {
          let currentPosition = this.props.htmlBook.rendition.getPosition();
          await this.props.htmlBook.rendition.goToChapterIndex(
            parseInt(currentPosition.chapterDocIndex) +
              (this.props.readerMode === "double" ? 2 : 1)
          );
        } else {
          if (index === this.nodeList.length - 1) {
            await this.props.htmlBook.rendition.nextChapter();
          } else {
            await this.props.htmlBook.rendition.next();
          }
        }
      }
      if (res === "end") {
        break;
      }
    }
    if (this.state.isAudioOn && this.props.isReading) {
      await TTSUtil.clearAudioPaths();
      TTSUtil.setAudioPaths();
      let position = this.props.htmlBook.rendition.getPosition();
      ConfigService.setObjectConfig(
        this.props.currentBook.key,
        position,
        "recordLocation"
      );
      this.nodeList = [];
      await this.handleAudio(epoch);
    }
  }
  async handleSystemRead(index, epoch = this.playbackEpoch) {
    if (
      epoch !== this.playbackEpoch ||
      this.state.isPaused ||
      !this.state.isAudioOn
    )
      return;
    if (index >= this.nodeList.length) {
      this.nodeList = [];
      await this.handleAudio(epoch);
      return;
    }
    this.setState({ currentIndex: index });
    void this.updateReaderCenterPlaybackLocator(index);
    let node = this.nodeList[index];
    let style = this.highlightUtil.buildTtsHighlightStyle(
      this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        ),
      ConfigService.getReaderConfig("textOrientation") === "vertical"
    );
    this.props.htmlBook.rendition.highlightAudioNode(node.text, style);
    toast.dismiss("tts-load");
    let res = await this.handleSystemSpeech(
      index,
      node.voiceName || ConfigService.getReaderConfig("voiceName"),
      parseFloat(ConfigService.getReaderConfig("voiceSpeed")) || 1
    );
    if (epoch !== this.playbackEpoch) return;

    if (res === "start") {
      let visibleTextList = await this.props.htmlBook.rendition.visibleText();

      let lastVisibleTextList = visibleTextList;
      if (
        this.props.currentBook.format === "PDF" &&
        !ConfigService.getAllListConfig("convertPDFBooks").includes(
          this.props.currentBook.key
        )
      ) {
      } else {
        let rawNodeList = visibleTextList.map((text) => {
          return this.splitTextForCurrentVoice(text);
        });

        lastVisibleTextList = rawNodeList.flat();
      }

      let isReachPageEnd = checkReachPageEnd(
        index,
        this.nodeList,
        lastVisibleTextList,
        this.props.currentBook
      );
      if (index === this.nodeList.length - 1) {
        isReachPageEnd = true;
      }
      const stopReason = this.getStopReasonForBoundary(
        isReachPageEnd,
        isReachPageEnd && index === this.nodeList.length - 1
      );
      if (stopReason) {
        await this.handleStop(stopReason);
        return;
      }
      if (isReachPageEnd) {
        if (
          this.props.currentBook.format === "PDF" &&
          !ConfigService.getAllListConfig("convertPDFBooks").includes(
            this.props.currentBook.key
          )
        ) {
          let currentPosition = this.props.htmlBook.rendition.getPosition();
          await this.props.htmlBook.rendition.goToChapterIndex(
            parseInt(currentPosition.chapterDocIndex) +
              (this.props.readerMode === "double" ? 2 : 1)
          );
        } else {
          if (index === this.nodeList.length - 1) {
            await this.props.htmlBook.rendition.nextChapter();
          } else {
            await this.props.htmlBook.rendition.next();
          }
        }
      }
      if (
        this.state.isAudioOn &&
        this.props.isReading &&
        index === this.nodeList.length
      ) {
        let position = this.props.htmlBook.rendition.getPosition();
        ConfigService.setObjectConfig(
          this.props.currentBook.key,
          position,
          "recordLocation"
        );
        this.nodeList = [];
        await this.handleAudio(epoch);
        return;
      }
      index++;
      if (
        this.nodeList[index] &&
        this.nodeList[index].voiceEngine !== "system"
      ) {
        await this.handleCustomRead(index, epoch);
      } else {
        await this.handleSystemRead(index, epoch);
      }
    } else if (res === "end") {
      return;
    }
  }
  handleSpeech = async (index: number) => {
    return new Promise<string>(async (resolve) => {
      let res = await TTSUtil.readAloud(index);
      if (res === "loaderror") {
        resolve("error");
      } else {
        let player = TTSUtil.getPlayer();
        player.on("end", async () => {
          if (!(this.state.isAudioOn && this.props.isReading)) {
            resolve("end");
          }
          resolve("start");
        });
      }
    });
  };
  handleSystemSpeech = async (
    index: number,
    voiceName: string,
    speed: number
  ) => {
    return new Promise<string>(async (resolve) => {
      var msg = new SpeechSynthesisUtterance();
      msg.text = this.nodeList[index].text
        .replace(/\s\s/g, "")
        .replace(/\r/g, "")
        .replace(/\n/g, "")
        .replace(/\t/g, "")
        .replace(/&/g, "")
        .replace(/\f/g, "");
      if (!voiceName) {
        voiceName = this.nativeVoices[0]?.name;
      }
      msg.voice = this.nativeVoices.find(
        (voice: any) => voice.name === voiceName
      );
      msg.rate = speed;
      window.speechSynthesis && window.speechSynthesis.cancel();
      window.speechSynthesis.speak(msg);
      msg.onerror = (err) => {
        console.error(err);
        resolve("end");
      };

      msg.onend = async () => {
        if (!(this.state.isAudioOn && this.props.isReading)) {
          resolve("end");
        }
        resolve("start");
      };
    });
  };
  handleVoiceLocaleList = () => {
    let voiceList = {};
    let totalVoiceList = this.voices;
    totalVoiceList.forEach((voice) => {
      if (!voiceList[voice.locale]) {
        voiceList[voice.locale] = [];
      }
      voiceList[voice.locale].push(voice);
    });
    let languageList: string[] = [];
    for (let voice of totalVoiceList) {
      if (!languageList.includes(voice.locale)) {
        languageList.push(voice.locale);
      }
    }
    languageList = languageList
      .map((lang, index) => ({ lang, index }))
      .sort((a, b) => {
        let lang = navigator.language || "en-US";
        let langCode = lang.split("-")[0];
        const aMatch = a.lang.startsWith(langCode);
        const bMatch = b.lang.startsWith(langCode);
        if (aMatch && bMatch) return a.index - b.index;
        if (aMatch) return -1;
        if (bMatch) return 1;
        return a.lang.localeCompare(b.lang);
      })
      .map((item) => item.lang);
    this.setState({ languageList, voiceList });
  };
  handleReaderCenterVoiceCatalog = (catalog: ReaderCenterVoiceCatalog) => {
    this.setState({ readerCenterVoiceCatalog: catalog }, () => {
      if (this.state.isAudioOn) {
        this.publishReaderCenterPlaybackState(
          this.getReaderCenterPlaybackState()
        );
      }
    });
  };

  getReaderCenterVoiceSelectValue = () => {
    const voiceEngine = ConfigService.getReaderConfig("voiceEngine") || "system";
    const voiceName = ConfigService.getReaderConfig("voiceName") || "";
    if (voiceEngine === READER_CENTER_DOUBAO_ENGINE) {
      const voiceId = this.state.readerCenterVoiceCatalog?.selectedVoiceId;
      return `doubao:${voiceId || (this.state.readerCenterVoiceCatalog ? "custom" : "pending")}`;
    }
    if (voiceEngine === "system") return `system:${voiceName}`;
    return `legacy:${voiceName}`;
  };

  handleReaderCenterVoiceChange = async (selectedValue: string) => {
    const previousEngine =
      ConfigService.getReaderConfig("voiceEngine") || "system";
    if (selectedValue.startsWith("doubao:")) {
      const voiceId = selectedValue.slice("doubao:".length);
      if (!voiceId || voiceId === "custom" || voiceId === "pending") return;
      try {
        const catalog = await readerCenterVoiceBridge.selectVoice(voiceId);
        ConfigService.setReaderConfig("voiceName", READER_CENTER_DOUBAO_VOICE.name);
        ConfigService.setReaderConfig("voiceEngine", READER_CENTER_DOUBAO_ENGINE);
        this.setState({ readerCenterVoiceCatalog: catalog });
        if (this.state.isAudioOn) {
          if (previousEngine === READER_CENTER_DOUBAO_ENGINE) {
            TTSUtil.prepareDoubaoVoiceChange(this.state.currentIndex);
            const nextIndex = this.state.currentIndex + 1;
            if (nextIndex < this.nodeList.length) {
              const speed =
                (parseFloat(ConfigService.getReaderConfig("voiceSpeed")) || 1) *
                  100 -
                100;
              void TTSUtil.cacheAudio(
                nextIndex,
                speed,
                this.props.plugins,
                this.nodeList,
                4,
                false,
                false
              );
            }
            this.publishReaderCenterPlaybackState(
              this.getReaderCenterPlaybackState()
            );
          } else {
            await this.handleVoiceSwitch(
              READER_CENTER_DOUBAO_VOICE.name,
              READER_CENTER_DOUBAO_ENGINE,
              previousEngine
            );
          }
        }
        toast.success(this.props.t("Setup successful"));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "豆包音色切换失败");
      }
      return;
    }

    if (!selectedValue.startsWith("system:")) return;
    const voiceName = selectedValue.slice("system:".length);
    const voice = this.nativeVoices.find((item: any) => item.name === voiceName);
    if (!voice) return;
    ConfigService.setReaderConfig("voiceName", voiceName);
    ConfigService.setReaderConfig("voiceEngine", "system");
    if (this.state.isAudioOn) {
      await this.handleVoiceSwitch(voiceName, "system", previousEngine);
    } else {
      this.forceUpdate();
    }
    toast.success(this.props.t("Setup successful"));
  };

  render() {
    const currentVoiceEngine =
      ConfigService.getReaderConfig("voiceEngine") || "system";
    const currentVoiceName = ConfigService.getReaderConfig("voiceName") || "";
    const isDoubaoMode = currentVoiceEngine === READER_CENTER_DOUBAO_ENGINE;
    const visibleVoiceOptions = isDoubaoMode
      ? [READER_CENTER_DOUBAO_VOICE, ...this.nativeVoices]
      : this.state.voiceList[this.state.voiceLocale] || this.voices;
    return (
      <>
        {this.props.isPlayerExpanded ? (
          <div className="reader-center-player-full">
            <div className="reader-center-player-heading">
              <div>
                <div className="reader-center-player-book">
                  {this.props.currentBook?.name || "正在朗读"}
                </div>
                <div className="reader-center-player-meta">
                  {this.playbackLocator?.chapterTitle || ""}
                  {this.playbackLocator?.logicalPage
                    ? ` · 第 ${this.playbackLocator.logicalPage} 页`
                    : ""}
                  {this.nodeList.length > 0
                    ? ` · 第 ${this.state.currentIndex + 1} / ${this.nodeList.length} 段`
                    : ""}
                </div>
              </div>
              <button
                className="reader-center-player-icon-button"
                title="收起"
                onClick={() => this.props.handlePlayerExpanded?.(false)}
              >
                ⌄
              </button>
            </div>
            <div className="reader-center-player-controls">
              <button
                title={this.props.t("Previous")}
                disabled={!this.state.isAudioOn}
                onClick={() => this.handlePrevSentence()}
              >
                ◀
              </button>
              <button
                className="reader-center-player-main-button"
                title={
                  !this.state.isAudioOn
                    ? this.props.t("Play")
                    : this.state.playbackError
                      ? "重试"
                      : this.state.isPaused
                        ? this.props.t("Resume")
                        : this.props.t("Pause")
                }
                onClick={() => {
                  if (!this.state.isAudioOn) this.handleStartAudio();
                  else if (this.state.playbackError) this.retryReaderCenterPlayback();
                  else if (this.state.isPaused) this.handlePauseResume();
                  else this.handlePauseAudio();
                }}
              >
                {this.state.playbackError
                  ? "↻"
                  : !this.state.isAudioOn || this.state.isPaused
                    ? "▶"
                    : "Ⅱ"}
              </button>
              <button
                title={this.props.t("Next")}
                disabled={!this.state.isAudioOn}
                onClick={() => this.handleNextSentence()}
              >
                ▶
              </button>
              <button
                title="返回正在朗读位置"
                disabled={!this.playbackLocator}
                onClick={() => this.focusReaderCenterPlayback()}
              >
                ◎
              </button>
              <button
                title={this.props.t("Stop")}
                disabled={!this.state.isAudioOn}
                onClick={() => this.handleStop()}
              >
                ■
              </button>
            </div>
            {this.state.playbackError && (
              <div className="reader-center-player-error">
                <span>{this.state.playbackError}</span>
                <button onClick={() => this.retryReaderCenterPlayback()}>重试</button>
              </div>
            )}
            <button
              type="button"
              className="reader-center-player-setting-row"
              onClick={() => this.toggleReaderCenterSettingsPanel("voice")}
            >
              <span>声音</span>
              <span>{this.getReaderCenterVoiceLabel()} ›</span>
            </button>
            {this.state.activeSettingsPanel === "voice" ? (
              <div className="reader-center-player-settings-panel reader-center-player-voice-panel">
                <div className="reader-center-player-settings-title">豆包语音</div>
                <div className="reader-center-player-choice-list">
                  {this.state.readerCenterVoiceCatalog?.voices.map((voice) => {
                    const value = `doubao:${voice.id}`;
                    const active = this.getReaderCenterVoiceSelectValue() === value;
                    return (
                      <button
                        type="button"
                        key={value}
                        className={active ? "active" : ""}
                        onClick={() =>
                          void this.handleReaderCenterVoiceChange(value).then(
                            () => this.closeReaderCenterSettingsPanel()
                          )
                        }
                      >
                        <span>{voice.label}</span>
                        {active ? <span>✓</span> : null}
                      </button>
                    );
                  })}
                  {!this.state.readerCenterVoiceCatalog ? (
                    <div className="reader-center-player-settings-muted">
                      正在读取豆包音色…
                    </div>
                  ) : null}
                </div>
                {this.nativeVoices.length > 0 ? (
                  <details className="reader-center-player-local-voices">
                    <summary>本机语音（{this.nativeVoices.length}）</summary>
                    <select
                      className="reader-center-player-local-voice-list"
                      size={Math.min(8, Math.max(4, this.nativeVoices.length))}
                      value={
                        currentVoiceEngine === "system"
                          ? `system:${currentVoiceName}`
                          : ""
                      }
                      onChange={(event) =>
                        void this.handleReaderCenterVoiceChange(event.target.value).then(
                          () => this.closeReaderCenterSettingsPanel()
                        )
                      }
                    >
                      {currentVoiceEngine !== "system" ? (
                        <option value="" disabled>
                          选择本机语音
                        </option>
                      ) : null}
                      {this.nativeVoices.map((voice: any) => (
                        <option value={`system:${voice.name}`} key={`system:${voice.name}`}>
                          {voice.displayName || voice.name}
                        </option>
                      ))}
                    </select>
                  </details>
                ) : null}
              </div>
            ) : null}

            <button
              type="button"
              className="reader-center-player-setting-row"
              onClick={() => this.toggleReaderCenterSettingsPanel("speed")}
            >
              <span>语速</span>
              <span>{this.getReaderCenterSpeedLabel()} ›</span>
            </button>
            {this.state.activeSettingsPanel === "speed" ? (
              <div className="reader-center-player-settings-panel">
                <div className="reader-center-player-speed-options">
                  {READER_CENTER_SPEED_PRESETS.map((preset) => {
                    const active =
                      (ConfigService.getReaderConfig("voiceSpeed") || "1") ===
                      preset.value;
                    return (
                      <button
                        type="button"
                        key={preset.value}
                        className={active ? "active" : ""}
                        onClick={() => this.handleReaderCenterSpeedChange(preset.value)}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              className="reader-center-player-setting-row"
              onClick={() => this.toggleReaderCenterSettingsPanel("stop")}
            >
              <span>停止</span>
              <span>{getReaderCenterStopRuleLabel(this.state.stopRule)} ›</span>
            </button>
            {this.state.activeSettingsPanel === "stop" ? (
              <div className="reader-center-player-settings-panel">
                <div className="reader-center-player-stop-options">
                  {READER_CENTER_STOP_OPTIONS.map((option) => {
                    const active = this.getStopRuleSelectValue() === option.value;
                    return (
                      <button
                        type="button"
                        key={option.value}
                        className={active ? "active" : ""}
                        onClick={() => {
                          this.handleStopRuleChange(option.value);
                          this.closeReaderCenterSettingsPanel();
                        }}
                      >
                        <span>{option.label}</span>
                        {active ? <span>✓</span> : null}
                      </button>
                    );
                  })}
                </div>
                {this.state.stopRule.type === "timer" ? (
                  <div className="reader-center-player-stop-label">
                    {formatReaderCenterStopRule(this.state.stopRule, this.state.timerNow)}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="reader-center-player-compact">
            <button
              title={this.props.t("Previous")}
              disabled={!this.state.isAudioOn}
              onClick={() => this.handlePrevSentence()}
            >
              ◀
            </button>
            <button
              className="reader-center-player-main-button"
              title={
                !this.state.isAudioOn
                  ? this.props.t("Play")
                  : this.state.playbackError
                    ? "重试"
                    : this.state.isPaused
                      ? this.props.t("Resume")
                      : this.props.t("Pause")
              }
              onClick={() => {
                if (!this.state.isAudioOn) this.handleStartAudio();
                else if (this.state.playbackError) this.retryReaderCenterPlayback();
                else if (this.state.isPaused) this.handlePauseResume();
                else this.handlePauseAudio();
              }}
            >
              {this.state.playbackError
                ? "↻"
                : !this.state.isAudioOn || this.state.isPaused
                  ? "▶"
                  : "Ⅱ"}
            </button>
            <button
              title={this.props.t("Next")}
              disabled={!this.state.isAudioOn}
              onClick={() => this.handleNextSentence()}
            >
              ▶
            </button>
            <span className="reader-center-player-progress">
              {this.nodeList.length > 0
                ? `${this.state.currentIndex + 1}/${this.nodeList.length}`
                : "—"}
            </span>
            <button
              title="返回正在朗读位置"
              disabled={!this.playbackLocator}
              onClick={() => this.focusReaderCenterPlayback()}
            >
              ◎
            </button>
            <button
              title={this.props.t("Stop")}
              disabled={!this.state.isAudioOn}
              onClick={() => this.handleStop()}
            >
              ■
            </button>
            <button
              title="展开"
              onClick={() => this.props.handlePlayerExpanded?.(true)}
            >
              ⌃
            </button>
          </div>
        )}
        <div
          className={
            typeof this.props.isPlayerExpanded === "boolean"
              ? "reader-center-player-legacy-settings"
              : ""
          }
        >
        <div
          className="setting-dialog-new-title"
          style={{
            marginLeft: "20px",
            width: "88%",
            marginTop: "20px",
            fontWeight: 500,
            display: isDoubaoMode ? "none" : undefined,
          }}
        >
          <Trans>Language</Trans>
          <select
            name=""
            className="lang-setting-dropdown"
            id="text-speech-locale"
            value={ConfigService.getReaderConfig("voiceLocale")}
            onChange={(event) => {
              ConfigService.setReaderConfig("voiceLocale", event.target.value);
              this.setState({ voiceLocale: event.target.value });
            }}
          >
            {this.state.languageList.map((item) => {
              return (
                <option value={item} key={item} className="lang-setting-option">
                  {langToName(item)}
                </option>
              );
            })}
          </select>
        </div>
        <div
          className="setting-dialog-new-title"
          style={{
            marginLeft: "20px",
            width: "88%",
            fontWeight: 500,
          }}
        >
          {this.renderVoicePreviewLabel(
            "Voice",
            ConfigService.getReaderConfig("voiceName"),
            ConfigService.getReaderConfig("voiceEngine")
          )}
          <select
            name=""
            className="lang-setting-dropdown"
            id="text-speech-voice"
            value={[
              ConfigService.getReaderConfig("voiceName"),
              ConfigService.getReaderConfig("voiceEngine"),
            ].join("#")}
            onChange={(event) => {
              let selectedValue = event.target.value;
              let [voiceName, plugin] = selectedValue.split("#");
              const previousEngine =
                ConfigService.getReaderConfig("voiceEngine");
              ConfigService.setReaderConfig("voiceName", voiceName);
              let voice = this.voices.find(
                (item) => item.name === voiceName && item.plugin === plugin
              );
              if (!voice) {
                return;
              }
              const newEngine = voice.plugin || "system";
              ConfigService.setReaderConfig("voiceEngine", newEngine);
              if (
                voice.plugin === "official-ai-voice-plugin" &&
                event.target.value.indexOf("Neural") > -1
              ) {
                toast(
                  this.props.t(
                    "Due to the high cost of Azure TTS voices, this voice will consume 5 times of your daily quota than normal voice"
                  ),
                  {
                    duration: 8000,
                    id: "costWarning",
                  }
                );
              }
              toast.success(this.props.t("Setup successful"));
              if (this.state.isAudioOn) {
                this.handleVoiceSwitch(voiceName, newEngine, previousEngine);
              }
              this.forceUpdate();
            }}
          >
            {visibleVoiceOptions.map(
              (item) => {
                return (
                  <option
                    value={[item.name, item.plugin].join("#")}
                    key={[item.name, item.plugin].join("#")}
                    className="lang-setting-option"
                  >
                    {this.props.t(item.displayName || item.name)}
                  </option>
                );
              }
            )}
          </select>
        </div>

        <div
          className="setting-dialog-new-title"
          style={{ marginLeft: "20px", width: "88%", fontWeight: 500 }}
        >
          <Trans>Speed</Trans>
          <select
            name=""
            id="text-speech-speed"
            className="lang-setting-dropdown"
            value={ConfigService.getReaderConfig("voiceSpeed") || "1"}
            onChange={(event) => {
              ConfigService.setReaderConfig("voiceSpeed", event.target.value);
              if (this.state.isAudioOn) {
                toast(this.props.t("Take effect in a while"));
              }
              this.forceUpdate();
            }}
          >
            {speedList.option.map((item) => (
              <option
                value={item.value}
                className="lang-setting-option"
                key={item.value}
              >
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div
          style={{
            marginTop: "20px",
            textAlign: "center",
            display: isDoubaoMode ? "none" : undefined,
          }}
        >
          <span
            style={{
              textDecoration: "underline",
              cursor: "pointer",
              textAlign: "center",
            }}
            onClick={() => {
              this.props.handleSetting(true);
              this.props.handleSettingMode("plugins");
            }}
          >
            <Trans>Add new voice</Trans>
          </span>
        </div>
        {/* Multi-role reading section */}
        <div
          className="setting-dialog-new-title"
          style={{
            marginLeft: "20px",
            width: "88%",
            marginTop: "20px",
            fontWeight: 500,
            display: isDoubaoMode ? "none" : undefined,
          }}
        >
          <span style={{ width: "calc(100% - 50px)" }}>
            <Trans>AI multi-role speech</Trans>
          </span>

          <span
            className="single-control-switch"
            onClick={() => {
              this.handleMultiRoleToggle(!this.state.multiRoleEnabled);
            }}
            style={this.state.multiRoleEnabled ? {} : { opacity: 0.6 }}
          >
            <span
              className="single-control-button"
              style={
                this.state.multiRoleEnabled
                  ? {
                      transform: "translateX(20px)",
                      transition: "transform 0.5s ease",
                    }
                  : {
                      transform: "translateX(0px)",
                      transition: "transform 0.5s ease",
                    }
              }
            ></span>
          </span>
        </div>
        <p
          className="setting-option-subtitle"
          style={{
            marginLeft: "20px",
            marginRight: "20px",
            display: isDoubaoMode ? "none" : undefined,
          }}
        >
          <Trans>
            {
              "Use AI to analyze books, with different characters reading aloud in different voices"
            }
          </Trans>
        </p>
        {!isDoubaoMode && this.state.multiRoleEnabled && (
          <>
            {/* Voice Type Selection */}
            <div
              className="setting-dialog-new-title"
              style={{ marginLeft: "20px", width: "88%", fontWeight: 500 }}
            >
              <Trans>Voice type</Trans>
              <select
                name=""
                className="lang-setting-dropdown"
                id="multi-role-voice-type"
                value={this.state.multiRoleVoiceType}
                onChange={(event) => {
                  this.setState({ multiRoleVoiceType: event.target.value });
                  ConfigService.setReaderConfig(
                    "multiRoleVoiceType",
                    event.target.value
                  );
                }}
              >
                <option value="" className="lang-setting-option">
                  {this.props.t("Please select")}
                </option>
                <option value="system" className="lang-setting-option">
                  {this.props.t("System voice")}
                </option>
                <option
                  value="official-ai-voice-plugin"
                  className="lang-setting-option"
                >
                  {this.props.t("Official AI Voice")}
                </option>
                <option value="custom" className="lang-setting-option">
                  {this.props.t("Custom voice")}
                </option>
              </select>
            </div>
            {/* Narrator voice */}
            <div
              className="setting-dialog-new-title"
              style={{ marginLeft: "20px", width: "88%", fontWeight: 500 }}
            >
              {this.renderVoicePreviewLabel(
                "Narrator voice",
                this.state.multiRoleNarratorVoice,
                this.state.multiRoleNarratorEngine
              )}
              <select
                name=""
                className="lang-setting-dropdown"
                id="multi-role-narrator-voice"
                value={
                  this.state.multiRoleNarratorVoice
                    ? [
                        this.state.multiRoleNarratorVoice,
                        this.state.multiRoleNarratorEngine,
                      ].join("#")
                    : ""
                }
                onChange={(event) => {
                  let selectedValue = event.target.value;
                  let [voiceName, plugin] = selectedValue.split("#");
                  ConfigService.setReaderConfig(
                    "multiRoleNarratorVoice",
                    voiceName
                  );
                  ConfigService.setReaderConfig(
                    "multiRoleNarratorEngine",
                    plugin || "system"
                  );
                  this.setState({
                    multiRoleNarratorVoice: voiceName,
                    multiRoleNarratorEngine: plugin || "system",
                  });
                  toast.success(this.props.t("Setup successful"));
                }}
              >
                <option value="" className="lang-setting-option">
                  {this.props.t("Please select")}
                </option>
                {this.getVoicesByType(this.state.multiRoleVoiceType).map(
                  (item) => (
                    <option
                      value={[item.name, item.plugin].join("#")}
                      key={[item.name, item.plugin].join("#")}
                      className="lang-setting-option"
                    >
                      {this.props.t(item.displayName || item.name)}
                    </option>
                  )
                )}
              </select>
            </div>
            {/* Male voice */}
            <div
              className="setting-dialog-new-title"
              style={{ marginLeft: "20px", width: "88%", fontWeight: 500 }}
            >
              {this.renderVoicePreviewLabel(
                "Male voice",
                this.state.multiRoleMaleVoice,
                this.state.multiRoleMaleEngine
              )}
              <select
                name=""
                className="lang-setting-dropdown"
                id="multi-role-male-voice"
                value={
                  this.state.multiRoleMaleVoice
                    ? [
                        this.state.multiRoleMaleVoice,
                        this.state.multiRoleMaleEngine,
                      ].join("#")
                    : ""
                }
                onChange={(event) => {
                  let selectedValue = event.target.value;
                  let [voiceName, plugin] = selectedValue.split("#");
                  ConfigService.setReaderConfig(
                    "multiRoleMaleVoice",
                    voiceName
                  );
                  ConfigService.setReaderConfig(
                    "multiRoleMaleEngine",
                    plugin || "system"
                  );
                  this.setState({
                    multiRoleMaleVoice: voiceName,
                    multiRoleMaleEngine: plugin || "system",
                  });
                  toast.success(this.props.t("Setup successful"));
                }}
              >
                <option value="" className="lang-setting-option">
                  {this.props.t("Please select")}
                </option>
                {this.getVoicesByType(this.state.multiRoleVoiceType)
                  .filter((item) => !item.gender || item.gender === "male")
                  .map((item) => (
                    <option
                      value={[item.name, item.plugin].join("#")}
                      key={[item.name, item.plugin].join("#")}
                      className="lang-setting-option"
                    >
                      {this.props.t(item.displayName || item.name)}
                    </option>
                  ))}
              </select>
            </div>
            {/* Female voice */}
            <div
              className="setting-dialog-new-title"
              style={{ marginLeft: "20px", width: "88%", fontWeight: 500 }}
            >
              {this.renderVoicePreviewLabel(
                "Female voice",
                this.state.multiRoleFemaleVoice,
                this.state.multiRoleFemaleEngine
              )}
              <select
                name=""
                className="lang-setting-dropdown"
                id="multi-role-female-voice"
                value={
                  this.state.multiRoleFemaleVoice
                    ? [
                        this.state.multiRoleFemaleVoice,
                        this.state.multiRoleFemaleEngine,
                      ].join("#")
                    : ""
                }
                onChange={(event) => {
                  let selectedValue = event.target.value;
                  let [voiceName, plugin] = selectedValue.split("#");
                  ConfigService.setReaderConfig(
                    "multiRoleFemaleVoice",
                    voiceName
                  );
                  ConfigService.setReaderConfig(
                    "multiRoleFemaleEngine",
                    plugin || "system"
                  );
                  this.setState({
                    multiRoleFemaleVoice: voiceName,
                    multiRoleFemaleEngine: plugin || "system",
                  });
                  toast.success(this.props.t("Setup successful"));
                }}
              >
                <option value="" className="lang-setting-option">
                  {this.props.t("Please select")}
                </option>
                {this.getVoicesByType(this.state.multiRoleVoiceType)
                  .filter((item) => !item.gender || item.gender === "female")
                  .map((item) => (
                    <option
                      value={[item.name, item.plugin].join("#")}
                      key={[item.name, item.plugin].join("#")}
                      className="lang-setting-option"
                    >
                      {this.props.t(item.displayName || item.name)}
                    </option>
                  ))}
              </select>
            </div>
            {/* Child voice */}
            <div
              className="setting-dialog-new-title"
              style={{ marginLeft: "20px", width: "88%", fontWeight: 500 }}
            >
              {this.renderVoicePreviewLabel(
                "Child voice",
                this.state.multiRoleChildVoice,
                this.state.multiRoleChildEngine
              )}
              <select
                name=""
                className="lang-setting-dropdown"
                id="multi-role-child-voice"
                value={
                  this.state.multiRoleChildVoice
                    ? [
                        this.state.multiRoleChildVoice,
                        this.state.multiRoleChildEngine,
                      ].join("#")
                    : ""
                }
                onChange={(event) => {
                  let selectedValue = event.target.value;
                  let [voiceName, plugin] = selectedValue.split("#");
                  ConfigService.setReaderConfig(
                    "multiRoleChildVoice",
                    voiceName
                  );
                  ConfigService.setReaderConfig(
                    "multiRoleChildEngine",
                    plugin || "system"
                  );
                  this.setState({
                    multiRoleChildVoice: voiceName,
                    multiRoleChildEngine: plugin || "system",
                  });
                  toast.success(this.props.t("Setup successful"));
                }}
              >
                <option value="" className="lang-setting-option">
                  {this.props.t("Please select")}
                </option>
                {this.getVoicesByType(this.state.multiRoleVoiceType).map(
                  (item) => (
                    <option
                      value={[item.name, item.plugin].join("#")}
                      key={[item.name, item.plugin].join("#")}
                      className="lang-setting-option"
                    >
                      {this.props.t(item.displayName || item.name)}
                    </option>
                  )
                )}
              </select>
            </div>
          </>
        )}
        </div>
      </>
    );
  }
}

export default TextToSpeech;
