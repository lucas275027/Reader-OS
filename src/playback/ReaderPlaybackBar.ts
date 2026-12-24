import type {
  ReaderPlaybackControlAction,
  ReaderPlaybackSession,
} from "./ReaderPlaybackCoordinator";
import { ReaderPlaybackCoordinator } from "./ReaderPlaybackCoordinator";

export interface ReaderPlaybackBarOptions {
  coordinator: ReaderPlaybackCoordinator;
  isReaderActive: () => boolean;
  revealReader: () => Promise<void>;
  root?: HTMLElement;
}

function button(label: string, title: string): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "reader-center-playback-bar-button";
  element.textContent = label;
  element.title = title;
  return element;
}

function describePosition(session: ReaderPlaybackSession): string {
  const locator = session.playbackLocator;
  if (locator?.segmentCount) {
    return `第 ${locator.segmentIndex + 1}/${locator.segmentCount} 段`;
  }
  if (locator?.logicalPage) return `第 ${locator.logicalPage} 页`;
  if (session.chapterTitle) return session.chapterTitle;
  return "正在朗读";
}

export class ReaderPlaybackBar {
  private readonly element: HTMLDivElement;
  private readonly metadata: HTMLDivElement;
  private readonly pauseResume: HTMLButtonElement;
  private readonly stop: HTMLButtonElement;
  private readonly returnReader: HTMLButtonElement;
  private readonly unsubscribe: () => void;

  constructor(private readonly options: ReaderPlaybackBarOptions) {
    this.element = document.createElement("div");
    this.element.className = "reader-center-playback-bar";
    this.element.hidden = true;

    this.metadata = document.createElement("div");
    this.metadata.className = "reader-center-playback-bar-metadata";
    this.pauseResume = button("Ⅱ", "暂停");
    this.stop = button("■", "停止");
    this.returnReader = button("↩", "返回 Reader");

    this.pauseResume.addEventListener("click", () => {
      const session = this.options.coordinator.getSession();
      if (!session) return;
      const action: ReaderPlaybackControlAction =
        session.state === "paused" ? "resume" : "pause";
      this.options.coordinator.control(action);
    });
    this.stop.addEventListener("click", () => {
      this.options.coordinator.control("stop");
    });
    this.returnReader.addEventListener("click", () => {
      void this.options.revealReader().then(() => {
        this.refresh();
        this.options.coordinator.control("focus-playback");
      });
    });

    this.element.append(
      this.metadata,
      this.pauseResume,
      this.stop,
      this.returnReader,
    );
    (this.options.root ?? document.body).append(this.element);
    this.unsubscribe = this.options.coordinator.subscribe(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    const session = this.options.coordinator.getSession();
    const visible = Boolean(session) && !this.options.isReaderActive();
    this.element.hidden = !visible;
    if (!session) return;
    this.metadata.textContent = `🎧 ${session.bookTitle} · ${describePosition(session)}`;
    this.pauseResume.textContent = session.state === "paused" ? "▶" : "Ⅱ";
    this.pauseResume.title = session.state === "paused" ? "继续" : "暂停";
  }

  dispose(): void {
    this.unsubscribe();
    this.element.remove();
  }
}
