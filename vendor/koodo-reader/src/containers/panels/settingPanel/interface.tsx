import BookModel from "../../../models/Book";
export interface SettingPanelProps {
  advancedControls?: React.ReactNode;
  currentBook: BookModel;
  backgroundColor: string;
  isSettingLocked: boolean;
  readerMode: string;
  t: (title: string) => string;
  handleSettingLock: (isSettingLocked: boolean) => void;
  renderBookFunc: () => void;
}
export interface SettingPanelState {
  themeRevision: number;
  isShowMenu: boolean;
  isSettingLocked: boolean;
}
