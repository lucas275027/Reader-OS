import React from "react";
import { PopupAssistProps, PopupAssistState, AiChatMessage } from "./interface";
import {
  ConfigService,
  KookitConfig,
} from "../../../assets/lib/kookit-extra-browser.min";
import { saveAs } from "file-saver";
import { getAnswerStream } from "../../../utils/request/reader";
import { chatStream } from "../../../utils/request/common";
import {
  openReaderCenterAiSettings,
  requestReaderCenterAi,
  requestReaderCenterAiStatus,
} from "../../../utils/reader/readerCenterHostBridge";
import {
  ReaderCenterAiRequestGate,
  buildReaderCenterSelectionQuestion,
} from "../../../utils/reader/readerCenterAiSelection";
import {
  buildReaderCenterAiPosterContent,
  ReaderCenterAiPosterContent,
} from "../../../utils/reader/readerCenterAiPoster";
import { getLatestReaderCenterAiExchange } from "../../../utils/reader/readerCenterAiAnswerActions";
import {AiPanel} from "../../../reader-ui/reader/AiPanel";
import {AiSharePanel} from "../../../reader-ui/reader/AiSharePanel";
class PopupAssist extends React.Component<PopupAssistProps, PopupAssistState> {
  chatBoxRef: React.RefObject<HTMLDivElement>;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  answerTextAccumulator: string = "";
  updateInterval: ReturnType<typeof setInterval> | null = null;
  isHydrating = false;
  private aiRequestGate = new ReaderCenterAiRequestGate();
  private pendingSelectionQuestion = false;
  private mounted = false;
  private requestPending = false;
  private questionAbort: AbortController | null = null;
  private statusAbort: AbortController | null = null;
  private statusGate = new ReaderCenterAiRequestGate();

  constructor(props: PopupAssistProps) {
    super(props);
    this.state = {
      answer: "",
      aiService: ConfigService.getReaderConfig("aiService") || "",
      isAddNew: false,
      isWaiting: false,
      question: "",
      chatHistory: [],
      askHistory: [],
      mode: "ask",
      inputQuestion: "",
      hostAiConfigured: null,
      hostAiError: "",
      selectedContext: "",
      posterContent: null,
      failedQuestion: "",
    };
    this.chatBoxRef = React.createRef();
    this.textareaRef = React.createRef();
  }

  MAX_HISTORY_LENGTH = 50;

  AI_ASK_HISTORY_KEY = "aiAskHistory";
  AI_CHAT_HISTORY_KEY = "aiChatHistory";

  getAssistantPlugins = () =>
    this.props.plugins.filter((item) => item.type === "assistant");

  openAiSettings = () => {
    if (this.props.embedded) {
      openReaderCenterAiSettings();
      return;
    }
    this.props.handleOpenMenu(false);
    this.props.handleMenuMode("");
    this.props.handleSetting(true);
    this.props.handleSettingMode("ai");
  };

  HISTORY_KEY_BY_MODE: Record<string, string> = {
    ask: this.AI_ASK_HISTORY_KEY,
    chat: this.AI_CHAT_HISTORY_KEY,
  };

  loadHistory = (bookKey: string, mode: "ask" | "chat"): AiChatMessage[] => {
    if (!bookKey) {
      return [];
    }
    const key = this.HISTORY_KEY_BY_MODE[mode];
    return ConfigService.getObjectConfig(bookKey, key, []);
  };

  saveHistory = (
    bookKey: string,
    mode: "ask" | "chat",
    messages: AiChatMessage[]
  ): void => {
    if (!bookKey) {
      return;
    }
    const key = this.HISTORY_KEY_BY_MODE[mode];
    const trimmed =
      messages.length <= this.MAX_HISTORY_LENGTH
        ? messages
        : messages.slice(messages.length - this.MAX_HISTORY_LENGTH);
    ConfigService.setObjectConfig(bookKey, trimmed, key);
  };

  startUpdateInterval() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    this.updateInterval = setInterval(() => {
      if (this.answerTextAccumulator) {
        this.setState({ answer: this.answerTextAccumulator });
        if (ConfigService.getReaderConfig("isManualScroll") !== "yes") {
          this.scrollToBottom();
        }
      }
    }, 150);
  }

  stopUpdateInterval(finalAnswer?: string) {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    if (finalAnswer !== undefined) {
      this.setState({ answer: finalAnswer });
    }
  }
  loadChatHistory() {
    const bookKey = this.props.currentBook?.key;
    if (!bookKey) {
      return;
    }
    this.isHydrating = true;
    this.setState(
      {
        askHistory: this.loadHistory(bookKey, "ask"),
        chatHistory: this.loadHistory(bookKey, "chat"),
      },
      () => {
        this.isHydrating = false;
        if (ConfigService.getReaderConfig("isManualScroll") !== "yes") {
          this.scrollToBottom();
        }
      }
    );
  }
  saveChatHistory() {
    const bookKey = this.props.currentBook?.key;
    if (!bookKey || this.isHydrating) {
      return;
    }
    this.saveHistory(bookKey, "ask", this.state.askHistory);
    this.saveHistory(bookKey, "chat", this.state.chatHistory);
  }
  consumeQuoteText = () => {
    const quoteText = (this.props.quoteText || "").trim();
    if (!quoteText) return;
    if (this.props.embedded) {
      this.aiRequestGate.invalidate();this.questionAbort?.abort();this.requestPending=false;
      this.pendingSelectionQuestion = true;
      const settledHistory =
        this.state.isWaiting && this.state.askHistory[this.state.askHistory.length - 1]?.role === "user"
          ? this.state.askHistory.slice(0, -1)
          : this.state.askHistory;
      this.setState(
        {
          selectedContext: quoteText.slice(0, 12000),
          askHistory: settledHistory,
          inputQuestion: "",
          isWaiting: false,
          hostAiError: "",
          posterContent: null,
        },
        () => {
          this.props.handleQuoteText("");
          if (this.state.hostAiConfigured) {
            void this.handleEmbeddedSelectionQuestion();
          }
        }
      );
      return;
    }
    this.setState({ inputQuestion: quoteText + "\n" }, () => {
      this.autoResizeTextarea();
      const el = this.textareaRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
    this.props.handleQuoteText("");
  };
  componentDidMount(): void {
    this.mounted = true;
    this.loadChatHistory();
    this.consumeQuoteText();
    if (this.props.embedded) {
      void this.refreshEmbeddedAiStatus();
      return;
    }
    this.props.handleFetchPlugins();
    if (!this.state.aiService) {
      const pluginList = this.getAssistantPlugins();
      if (pluginList.length > 0) {
        this.setState({
          aiService: pluginList[0].key,
        });
        ConfigService.setReaderConfig("aiService", pluginList[0].key);
      } else {
        this.setState({
          isAddNew: true,
        });
      }
    }
  }
  componentDidUpdate(
    prevProps: PopupAssistProps,
    prevState: PopupAssistState
  ): void {
    if (prevProps.currentBook?.key !== this.props.currentBook?.key) {
      this.aiRequestGate.invalidate(); this.statusGate.invalidate();
      this.questionAbort?.abort(); this.statusAbort?.abort(); this.requestPending=false;
      this.stopUpdateInterval();this.answerTextAccumulator="";this.pendingSelectionQuestion=false;
      this.setState({selectedContext:"",hostAiError:"",posterContent:null,isWaiting:false,inputQuestion:"",question:"",answer:"",failedQuestion:""});
      this.loadChatHistory();
      if(this.props.embedded)void this.refreshEmbeddedAiStatus();
      return;
    }
    if (this.props.embedded) {
      if (prevProps.quoteText !== this.props.quoteText && this.props.quoteText) this.consumeQuoteText();
      if (!this.isHydrating && prevState.askHistory !== this.state.askHistory) {
        const bookKey = this.props.currentBook?.key;
        if (bookKey) this.saveHistory(bookKey, "ask", this.state.askHistory);
      }
      return;
    }
    if (prevProps.plugins !== this.props.plugins) {
      const pluginList = this.getAssistantPlugins();
      const selectedIsValid = pluginList.some(
        (item) => item.key === this.state.aiService
      );
      if (pluginList.length > 0 && !selectedIsValid) {
        const aiService = pluginList[0].key;
        this.setState({ aiService, isAddNew: false });
        ConfigService.setReaderConfig("aiService", aiService);
        return;
      }
      if (pluginList.length > 0 && this.state.isAddNew) {
        this.setState({ isAddNew: false });
        return;
      }
      if (pluginList.length === 0 && !this.state.isAddNew) {
        this.setState({ isAddNew: true });
        return;
      }
    }
    if (prevProps.quoteText !== this.props.quoteText && this.props.quoteText) {
      this.consumeQuoteText();
    }
    if (this.isHydrating) {
      return;
    }
    const bookKey = this.props.currentBook?.key;
    if (!bookKey) {
      return;
    }
    if (prevState.askHistory !== this.state.askHistory) {
      this.saveHistory(bookKey, "ask", this.state.askHistory);
    }
    if (prevState.chatHistory !== this.state.chatHistory) {
      this.saveHistory(bookKey, "chat", this.state.chatHistory);
    }
  }
  componentWillUnmount(): void {
    this.mounted=false;
    this.aiRequestGate.invalidate();this.statusGate.invalidate();
    this.questionAbort?.abort();this.statusAbort?.abort();
    this.saveChatHistory();
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }
  refreshEmbeddedAiStatus = async () => {
    if (!this.props.embedded) {this.props.handleFetchPlugins();return;}
    this.statusAbort?.abort();const abort=new AbortController();this.statusAbort=abort;
    const token=this.statusGate.next();
    if(window.parent===window){this.setState({hostAiConfigured:false,hostAiError:"当前页面未连接 Obsidian Reader OS，请在插件中配置并使用 AI 问书。"});return;}
    this.setState({hostAiConfigured:null,hostAiError:""});
    try {
      const status=await requestReaderCenterAiStatus({signal:abort.signal});
      if(!this.mounted||!this.statusGate.isCurrent(token))return;
      this.setState({hostAiConfigured:status.configured,hostAiError:""},()=>{if(status.configured&&this.pendingSelectionQuestion)void this.handleEmbeddedSelectionQuestion();});
    }catch(error){if(this.mounted&&this.statusGate.isCurrent(token)&&!abort.signal.aborted)this.setState({hostAiConfigured:false,hostAiError:error instanceof Error?error.message:"无法连接 AI 问书服务"});}
  };
  handleEmbeddedSelectionQuestion = async () => {
    if (!this.pendingSelectionQuestion || !this.state.selectedContext) return;
    this.pendingSelectionQuestion = false;
    await this.handleEmbeddedQuestion(buildReaderCenterSelectionQuestion());
  };

  handleEmbeddedQuestion = async (question: string) => {
    const q=question.trim().slice(0,4000),bookKey=this.props.currentBook?.key || "";
    if(!q||!bookKey||this.requestPending)return;
    this.requestPending=true;
    const requestToken=this.aiRequestGate.next(),abort=new AbortController();this.questionAbort?.abort();this.questionAbort=abort;
    const all=this.state.askHistory,last=all[all.length-1];
    const history=(this.state.failedQuestion===q&&last?.role==='user'&&last.content===q?all.slice(0,-1):all).slice(-20);
    const userMessage:AiChatMessage={role:'user',content:q};
    this.setState({askHistory:[...history,userMessage],inputQuestion:"",question:q,answer:"",isWaiting:true,hostAiError:"",posterContent:null,failedQuestion:""},()=>{if(ConfigService.getReaderConfig('isManualScroll')!=='yes')this.scrollToBottom();});
    try {
      const answer=await requestReaderCenterAi({bookKey,bookTitle:(this.props.currentBook?.name||"").slice(0,300),chapter:(this.props.chapter||"").slice(0,1000),question:q,selectedText:this.state.selectedContext.slice(0,12000),context:(this.props.originalText||"").slice(0,40000),history},{signal:abort.signal});
      if(!this.mounted||!this.aiRequestGate.isCurrent(requestToken))return;
      this.setState({askHistory:[...history,userMessage,{role:'assistant',content:answer}],isWaiting:false,hostAiError:"",failedQuestion:""},()=>{if(ConfigService.getReaderConfig('isManualScroll')!=='yes')this.scrollToBottom();});
    }catch(error){
      if(!this.mounted||!this.aiRequestGate.isCurrent(requestToken)||abort.signal.aborted)return;
      this.setState((state)=>({isWaiting:false,hostAiError:error instanceof Error?error.message:'AI 问书请求失败',inputQuestion:state.inputQuestion || q,failedQuestion:q}));
    }finally{if(this.aiRequestGate.isCurrent(requestToken))this.requestPending=false;}
  };
  stopWaiting = () => {
    this.aiRequestGate.invalidate();this.questionAbort?.abort();this.requestPending=false;
    this.stopUpdateInterval();this.answerTextAccumulator="";
    this.setState(state=>({isWaiting:false,answer:"",inputQuestion:state.inputQuestion || state.question,failedQuestion:state.question,hostAiError:"已停止等待，可重试上次问题。"}));
  };
  retryQuestion = () => {
    if(this.props.embedded)return this.handleEmbeddedQuestion(this.state.failedQuestion);
    this.submitQuestion(this.state.failedQuestion);
  };
  submitQuestion = (question:string) => {
    if(this.props.embedded){void this.handleEmbeddedQuestion(question);return;}
    const q=question.trim().slice(0,4000);if(!q||this.requestPending)return;
    this.requestPending=true;
    const field=this.state.mode==='ask'?'askHistory':'chatHistory',all=this.state[field],last=all[all.length-1];
    const history=this.state.failedQuestion===q&&last?.role==='user'&&last.content===q?all.slice(0,-1):all;
    this.setState({[field]:[...history,{role:'user',content:q}],question:q,inputQuestion:"",answer:"",isWaiting:true,failedQuestion:"",hostAiError:""} as any,()=>{void this.handleAnswer();});
  };
  getLatestEmbeddedAnswer = () =>
    getLatestReaderCenterAiExchange(this.state.mode === "ask" ? this.state.askHistory : this.state.chatHistory);

  openAnswerPoster = () => {
    const latest = this.getLatestEmbeddedAnswer();
    if (!latest) return;
    this.setState({
      posterContent: buildReaderCenterAiPosterContent({
        answer: latest.answer,
        question: latest.question,
        bookTitle: this.props.currentBook?.name || "",
        chapter: this.props.chapter || "",
        quote: this.state.selectedContext,
      }),
    });
  };

  closeAnswerPoster = () => this.setState({ posterContent: null });

  copyLatestEmbeddedAnswer = async () => {
    const latest=this.getLatestEmbeddedAnswer();if(!latest)throw new Error("暂无可复制的回答");
    if(!navigator.clipboard?.writeText)throw new Error("当前环境无法访问剪贴板");
    await navigator.clipboard.writeText(latest.answer);
  };
  focusEmbeddedFollowUp = () => {
    const textarea = this.textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  };

  autoResizeTextarea = () => {
    const el = this.textareaRef.current;
    if (!el) return;
    const style = getComputedStyle(el);
    const lineHeight = parseFloat(style.lineHeight) || 20;
    const paddingTop = parseFloat(style.paddingTop) || 0;
    const paddingBottom = parseFloat(style.paddingBottom) || 0;
    const maxLines = 5;
    const maxHeight = lineHeight * maxLines + paddingTop + paddingBottom;
    // 先重置为最小高度，让 scrollHeight 反映真实内容高度
    el.style.height = "0px";
    const contentHeight = el.scrollHeight;
    if (contentHeight >= maxHeight) {
      el.style.height = maxHeight + "px";
      el.style.overflowY = "auto";
    } else {
      el.style.height = contentHeight + "px";
      el.style.overflowY = "hidden";
    }
  };
  scrollToBottom = () => {
    if (this.chatBoxRef.current && this.chatBoxRef.current.dataset.followPaused !== "true") {
      const scrollHeight = this.chatBoxRef.current.scrollHeight;
      const height = this.chatBoxRef.current.clientHeight;
      const maxScrollTop = scrollHeight - height;
      this.chatBoxRef.current.scrollTop = maxScrollTop > 0 ? maxScrollTop : 0;
    }
  };
  async handleAnswer() {
    let originalText =
      this.state.mode === "ask"
        ? this.props.originalText
            .replace(/(\r\n|\n|\r)/gm, "")
            .replace(/-/gm, "")
            // Remove common garbage characters
            .replace(
              /[^\x20-\x7E\u00A0-\u00FF\u0100-\u017F\u4E00-\u9FFF\u3000-\u303F]/g,
              ""
            )
            // Remove consecutive spaces
            .replace(/\s{2,}/g, " ")
            .trim()
        : "";
    if (
      (!this.state.aiService ||
        this.props.plugins.findIndex(
          (item) => item.key === this.state.aiService
        ) === -1) &&
      !this.props.isAuthed
    ) {
      this.setState({ isAddNew: true });
    }
    this.handleDoAnswer(originalText);
  }
  handleDoAnswer = async (text: string) => {
    const token=this.aiRequestGate.next();
    try {
      if (
        this.state.aiService &&
        this.state.aiService === "custom-ai-assistant-plugin"
      ) {
        let plugin = this.props.plugins.find(
          (item) => item.key === "custom-ai-assistant-plugin"
        );
        if (!plugin) {
          return;
        }
        let systemPrompt =
          ConfigService.getReaderConfig("aiAssistancePrompt") ||
          KookitConfig.DefaultPrompts.aiAssistance;
        if (this.state.mode === "ask") {
          systemPrompt = systemPrompt.replace("{text}", text);
        } else {
          systemPrompt = systemPrompt.replace("{text}", "");
        }
        let config: any = plugin.config || {};
        let chatHistory =
          this.state.mode === "ask"
            ? this.state.askHistory
            : this.state.chatHistory;
        // Build messages: system prompt as first user message, then history, then current question
        const historyMessages = chatHistory.slice(0, -1); // exclude the latest user message we just added
        const currentQuestion =
          chatHistory[chatHistory.length - 1]?.content || this.state.question;
        if (!currentQuestion) {
          return;
        }
        this.answerTextAccumulator = "";
        this.startUpdateInterval();
        await chatStream(
          config.endpoint,
          config.providerId,
          config.apiKey,
          config.modelId,
          systemPrompt + "\n\nUser question: " + currentQuestion,
          historyMessages,
          (result) => {
            if(!this.mounted||!this.aiRequestGate.isCurrent(token))return;
            if (result && result.done) {
              return;
            }
            if (result && result.text) {
              this.answerTextAccumulator += result.text;
            }
          }
        );
        if(!this.mounted||!this.aiRequestGate.isCurrent(token))return;
        this.stopUpdateInterval(this.answerTextAccumulator);
        const finalAnswer = this.answerTextAccumulator;
        this.answerTextAccumulator = "";
        if (this.state.mode === "ask") {
          this.setState({
            askHistory: [
              ...this.state.askHistory,
              { role: "assistant", content: finalAnswer },
            ],
            answer: "",
            question: "",
            isWaiting: false,
          });
        } else {
          this.setState({
            chatHistory: [
              ...this.state.chatHistory,
              { role: "assistant", content: finalAnswer },
            ],
            answer: "",
            question: "",
            isWaiting: false,
          });
        }
        if (ConfigService.getReaderConfig("isManualScroll") !== "yes") {
          this.scrollToBottom();
        }
      } else if (
        this.state.aiService &&
        this.state.aiService !== "official-ai-assistant-plugin"
      ) {
        throw new Error("此阅读助手尚不支持当前请求，请选择已配置的服务");
      } else if (this.props.isAuthed) {
        let plugin = this.props.plugins.find(
          (item) => item.key === "official-ai-assistant-plugin"
        );
        if (!plugin) {
          return;
        }
        this.answerTextAccumulator = "";
        this.startUpdateInterval();
        let res = await getAnswerStream(
          text,
          this.state.question,
          this.state.mode === "ask"
            ? this.state.askHistory
            : this.state.chatHistory,
          this.state.mode,
          (result) => {
            if(!this.mounted||!this.aiRequestGate.isCurrent(token))return;
            if (result && result.text) {
              this.answerTextAccumulator += result.text;
            }
          }
        );
        if(!this.mounted||!this.aiRequestGate.isCurrent(token))return;
        this.stopUpdateInterval(this.answerTextAccumulator);
        const finalAnswer = this.answerTextAccumulator;
        this.answerTextAccumulator = "";
        if (res.data && res.done) {
          if (this.state.mode === "ask") {
            this.setState({
              askHistory: [
                ...this.state.askHistory,
                {
                  role: "assistant",
                  content: finalAnswer,
                },
              ],
              answer: "",
              question: "",
              isWaiting: false,
            });
          } else {
            this.setState({
              chatHistory: [
                ...this.state.chatHistory,
                {
                  role: "assistant",
                  content: finalAnswer,
                },
              ],
              answer: "",
              question: "",
              isWaiting: false,
            });
          }
        }
        if (ConfigService.getReaderConfig("isManualScroll") !== "yes") {
          this.scrollToBottom();
        }
      } else {throw new Error("请先配置可用的阅读助手服务");}
    } catch (error) {
      if(!this.mounted||!this.aiRequestGate.isCurrent(token))return;
      this.stopUpdateInterval();
      this.setState({
        answer: "",isWaiting:false,hostAiError:error instanceof Error?error.message:"请求失败，请重试",failedQuestion:this.state.question,inputQuestion:this.state.inputQuestion || this.state.question,
      });
    } finally {if(this.aiRequestGate.isCurrent(token)){this.requestPending=false;if(this.mounted&&this.state.isWaiting)this.setState({isWaiting:false});}}
  };
  handleChangeAiService = (aiService: string) => {
    let plugin = this.props.plugins.find((item) => item.key === aiService);
    if (!plugin) {
      return;
    }
    if(this.state.isWaiting)this.stopWaiting();
    this.setState(
      {
        aiService: aiService,
        isAddNew: false,
      },
      () => {
        ConfigService.setReaderConfig("aiService", aiService);
        if (!plugin) return;
      }
    );
  };
  deleteExchange = (index: number) => {
    if (this.requestPending || this.state.isWaiting) return;
    const field=this.state.mode==='ask'?'askHistory':'chatHistory', messages=this.state[field];
    if (!Number.isInteger(index) || index<0 || messages[index]?.role!=='assistant') return;
    const start=messages[index-1]?.role==='user'?index-1:index;
    this.setState({[field]:messages.filter((_,i)=>i<start || i>index),answer:"",failedQuestion:"",hostAiError:"",posterContent:null} as any);
  };
  clearConversation = () => {
    if (this.requestPending || this.state.isWaiting) return;
    const field=this.state.mode==='ask'?'askHistory':'chatHistory';
    this.setState({[field]:[],answer:"",question:"",failedQuestion:"",hostAiError:"",posterContent:null} as any);
  };
  handleExportChatHistory = () => {
    const messages =
      this.state.mode === "ask"
        ? this.state.askHistory
        : this.state.chatHistory;
    if (messages.length === 0) {
      throw new Error("暂无可导出的对话");
    }
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const dateStr = `${year}-${month <= 9 ? "0" + month : month}-${
      day <= 9 ? "0" + day : day
    }`;
    const modeLabel = this.state.mode === "ask" ? "Reading" : "Chat";
    const bookName = this.props.currentBook?.name || "Unknown";
    const exportData = {
      bookName,
      mode: this.state.mode,
      exportedAt: now.toISOString(),
      messages,
    };
    saveAs(
      new Blob([JSON.stringify(exportData, null, 2)], {
        type: "application/json;charset=UTF-8",
      }),
      `ReaderOS-${modeLabel}-Assistant-${bookName.replace(/[\\/:*?"<>|]/g,"-")}-${dateStr}.json`
    );
  };
  render() {
    const messages=this.state.mode==='ask'?this.state.askHistory:this.state.chatHistory;
    const configured=this.props.embedded?this.state.hostAiConfigured:(!this.state.isAddNew&&!!this.state.aiService);
    return <><AiPanel key={this.props.currentBook?.key} bookTitle={this.props.currentBook?.name||""} chapter={this.props.chapter} selectedText={this.state.selectedContext} messages={messages} answer={this.state.answer} configured={configured} configurationError={this.props.embedded?this.state.hostAiError:undefined} busy={this.state.isWaiting} error={this.state.hostAiError} question={this.state.inputQuestion} embedded={!!this.props.embedded} canConfigure={!this.props.embedded||window.parent!==window} service={this.state.aiService} services={this.getAssistantPlugins().map(plugin=>({value:plugin.key,label:plugin.displayName}))} failedQuestion={this.state.failedQuestion} conversationRef={this.chatBoxRef} inputRef={this.textareaRef} onQuestion={inputQuestion=>this.setState({inputQuestion})} onSend={this.submitQuestion} onRetry={()=>{void this.retryQuestion();}} onStop={this.stopWaiting} onRefresh={()=>{void this.refreshEmbeddedAiStatus();}} onConfigure={this.openAiSettings} onService={this.handleChangeAiService} onRemoveSelection={()=>this.setState({selectedContext:""})} onCopy={this.copyLatestEmbeddedAnswer} onExport={this.handleExportChatHistory} onPoster={this.openAnswerPoster} onDelete={this.deleteExchange} onClear={this.clearConversation} hasAnswer={!!this.getLatestEmbeddedAnswer()}/>{this.state.posterContent&&<AiSharePanel poster={this.state.posterContent} onClose={this.closeAnswerPoster}/>}</>;
  }
}
export default PopupAssist;
