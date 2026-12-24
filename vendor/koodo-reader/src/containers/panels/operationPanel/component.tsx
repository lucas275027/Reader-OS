import React from "react";
import {BookmarkControl, FullscreenControl, ReadingStatistics} from "../../../reader-ui/reader/ReaderOperations";
import {Button} from "../../../reader-ui/primitives/Controls";
import Bookmark from "../../../models/Bookmark";


import { OperationPanelProps, OperationPanelState } from "./interface";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import { withRouter } from "react-router-dom";
import TTSUtil from "../../../utils/reader/ttsUtil";
import { isElectron } from "react-device-detect";
import { handleExitFullScreen, handleFullScreen } from "../../../utils/common";
import DatabaseService from "../../../utils/storage/databaseService";

declare var window: any;
function samePosition(saved: any, current: any): boolean {
  if (saved.cfi && current.cfi) return saved.cfi === current.cfi;
  const chapter = ["chapterDocIndex", "chapterHref"].find((key) =>
    saved[key] != null && saved[key] !== "" && current[key] != null && current[key] !== ""
  );
  if (chapter && String(saved[chapter]) !== String(current[chapter])) return false;
  for (const key of ["page", "count", "percentage"]) {
    if (saved[key] != null && saved[key] !== "" && current[key] != null && current[key] !== "")
      return String(saved[key]) === String(current[key]);
  }
  return false;
}
class OperationPanel extends React.Component<
  OperationPanelProps,
  OperationPanelState
> {
  timeStamp: number;
  speed: number;
  timer: any;
  private mounted = false;
  private request = 0;
  private bookmarkBusy = false;
  private rendition: any;

  constructor(props: OperationPanelProps) {
    super(props);
    this.state = {
      isBookmark: false,
      time: 0,
      currentPercentage: ConfigService.getObjectConfig(
        this.props.currentBook.key,
        "recordLocation",
        {}
      )
        ? ConfigService.getObjectConfig(
            this.props.currentBook.key,
            "recordLocation",
            {}
          ).percentage
        : 0,
      timeLeft: 0,
      isFullscreen: !!document.fullscreenElement,
    };
    this.timeStamp = Date.now();
    this.speed = 30000;
  }

  handleFullscreenChange = () => {
    const isNowFullscreen = !!document.fullscreenElement;
    ConfigService.setReaderConfig(
      "isFullscreen",
      isNowFullscreen ? "yes" : "no"
    );
    this.setState({ isFullscreen: isNowFullscreen });
  };

  componentDidMount() {
    this.mounted = true;
    document.addEventListener("fullscreenchange", this.handleFullscreenChange);
    window.addEventListener("resize", this.handleFullscreenChange);
    this.bindRendition();
  }
  private bindRendition() {
    if (this.props.variant === "fullscreen") return;
    this.rendition = this.props.htmlBook?.rendition;
    this.timeStamp = Date.now();
    this.rendition?.on("page-changed", this.handlePageChanged);
    if (this.props.variant === "bookmark") void this.handleDisplayBookmark();
  }
  private unbindRendition() {
    this.request++;
    // Kookit's off(name) removes all listeners: remove only our own callback.
    const listeners = this.rendition?.callbacks?.base?.["page-changed"];
    if (Array.isArray(listeners)) {
      const index = listeners.indexOf(this.handlePageChanged);
      if (index !== -1) listeners.splice(index, 1);
    }
    this.rendition = null;
  }
  componentDidUpdate(previous: OperationPanelProps) {
    if (previous.htmlBook?.rendition !== this.props.htmlBook?.rendition || previous.currentBook.key !== this.props.currentBook.key) {
      this.unbindRendition();
      this.setState({ isBookmark: false, timeLeft: 0 });
      this.bindRendition();
    } else if (this.props.variant === "bookmark" && previous.bookmarks !== this.props.bookmarks) {
      void this.handleDisplayBookmark();
    }
  }
  private handlePageChanged = async () => {
    if (!this.mounted) return;
    if (this.props.variant === "bookmark") return this.handleDisplayBookmark();
    const rendition = this.rendition;
    this.speed = Date.now() - this.timeStamp;
    this.timeStamp = Date.now();
    const pageProgress = await rendition.getProgress();
    if (!this.mounted || rendition !== this.rendition) return;
    this.setState({
      timeLeft:
        ((pageProgress.totalPage - pageProgress.currentPage) * this.speed) / 1000,
    });
  };

  componentWillUnmount() {
    this.mounted = false;
    this.unbindRendition();
    document.removeEventListener(
      "fullscreenchange",
      this.handleFullscreenChange
    );
    window.removeEventListener("resize", this.handleFullscreenChange);
  }

  handleShortcut() {}
  async handleScreen() {
    try {
      if (document.fullscreenElement) {
        await handleExitFullScreen();
      } else {
        await handleFullScreen();
      }
    } catch (error) {
      ConfigService.setReaderConfig("isFullscreen", "no");
      this.setState({ isFullscreen: false });
      this.setState({error: this.props.t("Unable to enter full screen")});
    }
  }
  async handleExit() {
    ConfigService.setReaderConfig("isFullscreen", "no");
    this.props.handleReadingState(false);
    this.props.handleSearch(false);
    window.speechSynthesis && window.speechSynthesis.cancel();
    TTSUtil.pauseAudio();
    try {
      await handleExitFullScreen();
    } catch (error) {
      console.warn("Reader Center could not exit fullscreen during cleanup", error);
    }
    if (this.props.htmlBook) {
      this.props.handleHtmlBook(null);
    }
    if (isElectron) {
      if (ConfigService.getReaderConfig("isOpenInMain") === "yes") {
        window.require("electron").ipcRenderer.invoke("exit-tab", "ping");
      } else {
        window.close();
      }
    } else {
      ConfigService.setReaderConfig("isFinishWebReading", "yes");
      window.parent.postMessage(
        { type: "reader-center:navigate-library" },
        "*"
      );
    }
  }
  private getLivePosition() {
    if (this.props.htmlBook?.key !== this.props.currentBook.key) return null;
    const position = this.props.htmlBook?.rendition?.getPosition();
    return position && ["cfi", "page", "count", "percentage"].some((key) =>
      position[key] != null && position[key] !== ""
    ) ? { ...position } : null;
  }
  private async matchingBookmarks(bookKey: string, position: any) {
    const bookmarks = await DatabaseService.getRecordsByBookKey(bookKey, "bookmarks");
    return bookmarks.filter((bookmark: Bookmark) => {
      try { return samePosition(JSON.parse(bookmark.cfi), position); } catch { return false; }
    });
  }
  private handleToggleBookmark = async () => {
    if (this.bookmarkBusy) return;
    const position = this.getLivePosition();
    if (!position) return;
    const bookKey = this.props.currentBook.key;
    const rendition = this.props.htmlBook.rendition;
    this.bookmarkBusy = true;
    this.setState({ isBusy: true, error: "" });
    try {
      const matches = await this.matchingBookmarks(bookKey, position);
      if (matches.length) {
        for (const bookmark of matches) await DatabaseService.deleteRecord(bookmark.key, "bookmarks");
      } else {
        const text = position.text || (await rendition.visibleText()).join(" ");
        await DatabaseService.saveRecord(new Bookmark(bookKey, JSON.stringify(position),
          text.replace(/\s+/g, " ").slice(0, 200), position.percentage, position.chapterTitle
        ), "bookmarks");
      }
      this.props.handleFetchBookmarks();
      if (this.mounted) await this.handleDisplayBookmark();
    } catch {
      if(this.mounted) this.setState({error:this.props.t("Unable to update bookmark")});
    } finally {
      this.bookmarkBusy = false;
      if (this.mounted) this.setState({ isBusy: false });
    }
  };
  async handleDisplayBookmark() {
    const request = ++this.request;
    const position = this.getLivePosition();
    try {
      const matches = position ? await this.matchingBookmarks(this.props.currentBook.key, position) : [];
      if (this.mounted && request === this.request) this.setState({ isBookmark: matches.length > 0 });
    } catch (error) {
      console.error("Reader Center could not load bookmarks", error);
    }
  }
  render() {
    const bookmark=<BookmarkControl checked={this.state.isBookmark} busy={this.state.isBusy} disabled={this.props.disabled} onClick={this.handleToggleBookmark} error={this.state.error}/>;
    const fullscreen=<FullscreenControl compact={this.props.compact} active={this.state.isFullscreen} onClick={()=>{void this.handleScreen();}} error={this.state.error}/>;
    const stats=<ReadingStatistics currentSeconds={this.props.currentDuration||0} remainingSeconds={this.state.timeLeft}/>;
    if(this.props.variant==="bookmark") return bookmark;
    if(this.props.variant==="fullscreen") return fullscreen;
    if(this.props.variant==="stats") return stats;
    return <div>{stats}<Button onClick={()=>{void this.handleExit();}}>返回书库</Button>{bookmark}{fullscreen}</div>;
  }
}
export default withRouter(OperationPanel as any);
