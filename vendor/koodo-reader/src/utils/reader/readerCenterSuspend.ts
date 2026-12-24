interface SuspendRendition {
  getPosition(): object;
}

interface SuspendConfig {
  setObjectConfig(bookKey: string, value: object, name: string): void;
}

interface SuspendStateDependencies {
  requestId: string;
  bookKey: string;
  route: string;
  rendition: SuspendRendition;
  config: SuspendConfig;
}

export interface ReaderCenterSuspendState {
  type: "reader-center:suspend-state";
  requestId: string;
  bookKey: string;
  route: string;
  position: object;
}

export function createReaderCenterSuspendState({
  requestId,
  bookKey,
  route,
  rendition,
  config,
}: SuspendStateDependencies): ReaderCenterSuspendState {
  const position = rendition.getPosition();
  if (!position || typeof position !== "object" || Array.isArray(position)) {
    throw new Error("Reader position is unavailable");
  }
  config.setObjectConfig(bookKey, position, "recordLocation");
  return {
    type: "reader-center:suspend-state",
    requestId,
    bookKey,
    route,
    position,
  };
}
