export type ReaderPlaybackState =
  | "idle"
  | "playing"
  | "paused"
  | "recovering"
  | "error";

export type ReaderPlaybackControlAction =
  | "pause"
  | "resume"
  | "stop"
  | "previous"
  | "next"
  | "focus-playback";

export interface ReaderPlaybackLocator {
  bookKey: string;
  chapterIndex: number | null;
  chapterTitle: string;
  logicalPage: number | null;
  route: string | null;
  segmentIndex: number;
  segmentCount: number;
  textAnchor: string;
}

export type ReaderStopRule =
  | { type: "continuous" }
  | { type: "page-group" }
  | { type: "chapter" }
  | { type: "timer"; minutes: 15 | 30 | 60 | 90; deadline: number };

export interface ReaderPlaybackSession {
  sessionId: string;
  state: ReaderPlaybackState;
  bookKey: string;
  bookTitle: string;
  chapterTitle: string;
  playbackLocator: ReaderPlaybackLocator | null;
  voiceLabel: string;
  speed: number;
  stopRule: ReaderStopRule;
  startedAt: number;
  updatedAt: number;
}

type PlaybackOwner = object & {
  sendPlaybackControl?: (
    action: ReaderPlaybackControlAction,
    sessionId?: string,
  ) => boolean;
};
type PlaybackListener = () => void;

const LEASE_STATES = new Set<ReaderPlaybackState>([
  "playing",
  "paused",
  "recovering",
  "error",
]);

function cloneSession(session: ReaderPlaybackSession): ReaderPlaybackSession {
  return {
    ...session,
    playbackLocator: session.playbackLocator
      ? { ...session.playbackLocator }
      : null,
    stopRule: { ...session.stopRule },
  };
}

export class ReaderPlaybackCoordinator {
  private owner: PlaybackOwner | null = null;
  private session: ReaderPlaybackSession | null = null;
  private readonly listeners = new Set<PlaybackListener>();

  setSession(owner: PlaybackOwner, session: ReaderPlaybackSession): void {
    this.owner = owner;
    this.session = cloneSession(session);
    this.publishChange();
  }

  endSession(owner: PlaybackOwner, sessionId?: string): boolean {
    if (
      this.owner !== owner ||
      !this.session ||
      (sessionId !== undefined && this.session.sessionId !== sessionId)
    ) {
      return false;
    }
    this.owner = null;
    this.session = null;
    this.publishChange();
    return true;
  }

  releaseOwner(owner: PlaybackOwner): boolean {
    return this.endSession(owner);
  }

  hasLease(owner: PlaybackOwner): boolean {
    return (
      this.owner === owner &&
      this.session !== null &&
      LEASE_STATES.has(this.session.state)
    );
  }

  getSession(): ReaderPlaybackSession | null {
    return this.session ? cloneSession(this.session) : null;
  }

  control(action: ReaderPlaybackControlAction): boolean {
    if (!this.owner || !this.session || !this.owner.sendPlaybackControl) {
      return false;
    }
    return this.owner.sendPlaybackControl(action, this.session.sessionId);
  }

  subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    const hadState = this.owner !== null || this.session !== null;
    this.owner = null;
    this.session = null;
    if (hadState) {
      this.publishChange();
    }
    this.listeners.clear();
  }

  private publishChange(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
