export type ReaderCenterSelectionActionKey =
  | "copy"
  | "highlight"
  | "delete-highlight"
  | "note"
  | "knowledge-card"
  | "ask-ai"
  | "listen-current";

export interface ReaderCenterSelectionAction {
  key: ReaderCenterSelectionActionKey;
  label: string;
  icon: string;
}

const COMMON_TAIL: ReaderCenterSelectionAction[] = [
  { key: "note", label: "写想法", icon: "note" },
  { key: "knowledge-card", label: "知识卡", icon: "idea" },
  { key: "ask-ai", label: "AI问书", icon: "ai-assist" },
  { key: "listen-current", label: "听当前", icon: "earphone" },
];

export function getReaderCenterSelectionActions(
  hasExistingHighlight: boolean,
  hasNote = false
): ReaderCenterSelectionAction[] {
  return [
    { key: "copy", label: "复制", icon: "copy" },
    hasExistingHighlight
      ? { key: "delete-highlight", label: "删除划线", icon: "delete" }
      : { key: "highlight", label: "划线", icon: "highlight" },
    ...COMMON_TAIL.map((action) =>
      action.key === "note" && hasExistingHighlight && hasNote
        ? { ...action, label: "编辑想法" }
        : action
    ),
  ];
}
