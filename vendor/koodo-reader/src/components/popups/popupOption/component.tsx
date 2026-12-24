import React from "react";
import "./popupOption.css";

import { PopupOptionProps } from "./interface";
import toast from "react-hot-toast";
import { getSelection, getSelectionSentence } from "../../../utils/reader/mouseEvent";
import copy from "copy-text-to-clipboard";
import { getIframeDoc } from "../../../utils/reader/docUtil";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import DatabaseService from "../../../utils/storage/databaseService";
import {
  postAnnotationDelete,
} from "../../../utils/reader/readerCenterAnnotationBridge";
import {
  READER_CENTER_DOUBAO_ENGINE,
  READER_CENTER_DOUBAO_VOICE,
} from "../../../utils/reader/readerCenterTtsBridge";
import { readerCenterVoiceBridge } from "../../../utils/reader/readerCenterVoiceBridge";
import {
  getReaderCenterSelectionActions,
  ReaderCenterSelectionActionKey,
} from "../readerCenterSelectionActions";
import { createKnowledgeCardFromSelection } from "../../../utils/reader/readerCenterKnowledgeCardSelection";

import { READER_CENTER_OPEN_AI_EVENT } from "../../../utils/reader/mouseEvent";
import { activateReaderCenterSpeechEntry } from "../../../utils/reader/readerCenterSpeechEntry";

class PopupOption extends React.Component<PopupOptionProps> {
  getActiveNote = async () => {
    if (!this.props.noteKey) return null;
    return DatabaseService.getRecord(this.props.noteKey, "notes");
  };

  getActionText = async (preferSentence = false) => {
    const note = await this.getActiveNote();
    if (note?.text) return String(note.text).trim();
    if (preferSentence) {
      const sentence = getSelectionSentence(this.props.currentBook.format);
      if (sentence) return sentence;
    }
    return getSelection(this.props.currentBook.format).trim();
  };

  closeMenu = () => {
    this.props.handleOpenMenu(false);
    this.props.handleMenuMode("");
  };

  handleNote = () => {
    this.props.handleMenuMode("note");
    this.props.handleOpenMenu(true);
  };

  handleCopy = async () => {
    let text = await this.getActionText();
    if (!text) return;
    if (
      this.props.currentBook.format === "PDF" &&
      !ConfigService.getAllListConfig("convertPDFBooks").includes(
        this.props.currentBook.key
      )
    ) {
      text = text.split("\n").join(" ").trim();
    }
    copy(text);
    this.closeMenu();
    if (!this.props.noteKey) {
      const docs = getIframeDoc(this.props.currentBook.format);
      for (const doc of docs) doc?.getSelection()?.empty();
    }
    toast.success(this.props.t("Copying successful"));
  };

  handleDeleteHighlight = async () => {
    const note = await this.getActiveNote();
    if (!note || !this.props.noteKey) return;
    await DatabaseService.deleteRecord(this.props.noteKey, "notes");
    postAnnotationDelete(note, this.props.currentBook);
    this.props.htmlBook?.rendition?.removeOneNote?.(
      this.props.noteKey,
      note.chapterIndex ?? this.props.chapterDocIndex
    );
    this.props.handleFetchNotes();
    this.props.handleNoteKey("");
    this.closeMenu();
    toast.success(this.props.t("Deletion successful"));
  };

  preferDoubaoWhenAvailable = () => {
    if (!readerCenterVoiceBridge.isEmbeddedRuntime()) return;
    ConfigService.setReaderConfig("voiceName", READER_CENTER_DOUBAO_VOICE.name);
    ConfigService.setReaderConfig("voiceEngine", READER_CENTER_DOUBAO_ENGINE);
    if (!readerCenterVoiceBridge.getCatalog()) {
      readerCenterVoiceBridge.requestCatalog();
    }
  };

  handleReadFromHere = async () => {
    const text = await this.getActionText(true);
    if (!text) return;
    this.preferDoubaoWhenAvailable();
    this.props.handleSpeechStartText(text);
    this.props.handleSpeechAutoStart(true);
    activateReaderCenterSpeechEntry(document, () => {
      this.props.handleSpeechDialog(true);
    });
    this.props.handleOpenMenu(false);
  };

  handleAssistant = async () => {
    const text = await this.getActionText();
    if (!text) return;
    let chapterText = "";
    try {
      chapterText = (await this.props.htmlBook?.rendition?.chapterText?.()) || "";
    } catch (error) {
      console.warn("Reader Center could not prepare AI chapter context", error);
    }
    this.props.handleOriginalText(chapterText || text);
    this.props.handleQuoteText(text);
    this.props.handleOpenMenu(false);
    this.props.handleMenuMode("");
    window.dispatchEvent(new CustomEvent(READER_CENTER_OPEN_AI_EVENT));
  };

  handleKnowledgeCard = async () => {
    const text = await this.getActionText();
    if (!text) return;
    try {
      await createKnowledgeCardFromSelection({
        text,
        bookKey: this.props.currentBook?.key,
        bookTitle: this.props.currentBook?.name,
        chapter: this.props.chapter,
      });
      this.closeMenu();
      toast.success("已生成知识卡");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "知识卡保存失败，请重试"
      );
    }
  };

  handleOptionClick = (action: ReaderCenterSelectionActionKey) => {
    switch (action) {
      case "copy":
        void this.handleCopy();
        break;
      case "highlight":
        this.props.handleHighlightPickerToggle();
        break;
      case "delete-highlight":
        void this.handleDeleteHighlight();
        break;
      case "note":
        this.handleNote();
        break;
      case "knowledge-card":
        void this.handleKnowledgeCard();
        break;
      case "ask-ai":
        void this.handleAssistant();
        break;
      case "listen-current":
        void this.handleReadFromHere();
        break;
    }
  };

  render() {
    const actions = getReaderCenterSelectionActions(Boolean(this.props.noteKey));
    return (
      <div className="reader-center-selection-toolbar" role="toolbar">
        {actions.map((action) => (
          <button
            type="button"
            key={action.key}
            className={`reader-center-selection-action reader-center-selection-${action.key}`}
            onClick={() => this.handleOptionClick(action.key)}
            title={action.label}
          >
            <span className={`icon-${action.icon}`} aria-hidden="true" />
            <span className="reader-center-selection-action-label">
              {action.label}
            </span>
          </button>
        ))}
      </div>
    );
  }
}

export default PopupOption;
