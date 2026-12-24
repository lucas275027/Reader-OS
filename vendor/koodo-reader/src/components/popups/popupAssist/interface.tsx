import PluginModel from "../../../models/Plugin";
import BookModel from "../../../models/Book";
import type { ReaderCenterAiPosterContent } from "../../../utils/reader/readerCenterAiPoster";
export type AiChatMessage = {
  role: "user" | "assistant";
  content: string;
};
export interface PopupAssistProps {
  embedded?: boolean;
  chapter?: string;
  currentBook: BookModel;
  originalText: string;
  quoteText: string;
  plugins: PluginModel[];
  isAuthed: boolean;
  handleQuoteText: (quoteText: string) => void;
  handleOpenMenu: (isOpenMenu: boolean) => void;
  handleMenuMode: (menu: string) => void;
  handleFetchPlugins: () => void;
  handleSetting: (isShow: boolean) => void;
  handleSettingMode: (settingMode: string) => void;
  t: (title: string) => string;
}
export interface PopupAssistState {
  failedQuestion: string;
  aiService: string;
  isAddNew: boolean;
  isWaiting: boolean;
  question: string;
  askHistory: AiChatMessage[];
  chatHistory: AiChatMessage[];
  answer: string;
  mode: string;
  inputQuestion: string;
  hostAiConfigured: boolean | null;
  hostAiError: string;
  selectedContext: string;
  posterContent: ReaderCenterAiPosterContent | null;
}
