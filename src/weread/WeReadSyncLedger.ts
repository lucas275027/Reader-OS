export interface WeReadBookBinding {
  remoteBookId: string;
  method: "automatic" | "manual";
}

export interface WeReadAnnotationLink {
  localAnnotationId: string;
  localBookKey: string;
  remoteUpdatedAt: number;
}

export interface WeReadLedgerData {
  version: 1;
  bindings: Record<string, WeReadBookBinding>;
  annotations: Record<string, WeReadAnnotationLink>;
}

export function createEmptyWeReadLedger(): WeReadLedgerData {
  return { version: 1, bindings: {}, annotations: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

const FORBIDDEN_CREDENTIAL_FIELDS = new Set([
  "apiKey",
  "cookie",
  "cookies",
  "token",
  "accessToken",
  "refreshToken",
  "secret",
]);

function containsCredential(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsCredential);
  if (!isRecord(value)) return false;
  return Object.entries(value).some(
    ([key, nested]) =>
      FORBIDDEN_CREDENTIAL_FIELDS.has(key) || containsCredential(nested),
  );
}

export function parseWeReadLedger(value: unknown): WeReadLedgerData {
  if (containsCredential(value)) {
    throw new Error("同步账本不得包含凭据");
  }
  if (!isRecord(value) || value.version !== 1) {
    throw new Error("微信读书同步账本损坏");
  }
  if (!isRecord(value.bindings) || !isRecord(value.annotations)) {
    throw new Error("微信读书同步账本损坏");
  }
  const bindings: Record<string, WeReadBookBinding> = {};
  for (const [localBookKey, raw] of Object.entries(value.bindings)) {
    if (
      !localBookKey ||
      !isRecord(raw) ||
      typeof raw.remoteBookId !== "string" ||
      !raw.remoteBookId ||
      (raw.method !== "automatic" && raw.method !== "manual")
    ) {
      throw new Error("微信读书同步账本损坏");
    }
    bindings[localBookKey] = {
      remoteBookId: raw.remoteBookId,
      method: raw.method,
    };
  }
  const annotations: Record<string, WeReadAnnotationLink> = {};
  for (const [remoteId, raw] of Object.entries(value.annotations)) {
    if (
      !remoteId ||
      !isRecord(raw) ||
      typeof raw.localAnnotationId !== "string" ||
      !raw.localAnnotationId ||
      typeof raw.localBookKey !== "string" ||
      !raw.localBookKey ||
      typeof raw.remoteUpdatedAt !== "number" ||
      !Number.isSafeInteger(raw.remoteUpdatedAt) ||
      raw.remoteUpdatedAt < 0
    ) {
      throw new Error("微信读书同步账本损坏");
    }
    annotations[remoteId] = {
      localAnnotationId: raw.localAnnotationId,
      localBookKey: raw.localBookKey,
      remoteUpdatedAt: raw.remoteUpdatedAt,
    };
  }
  return { version: 1, bindings, annotations };
}

export class WeReadSyncLedger {
  private readonly data: WeReadLedgerData;

  constructor(data: WeReadLedgerData) {
    this.data = parseWeReadLedger(data);
  }

  bindBook(
    localBookKey: string,
    remoteBookId: string,
    method: WeReadBookBinding["method"],
  ): void {
    this.data.bindings[localBookKey] = { remoteBookId, method };
  }

  getBookBinding(localBookKey: string): WeReadBookBinding | null {
    const binding = this.data.bindings[localBookKey];
    return binding ? { ...binding } : null;
  }

  upsertAnnotation(remoteId: string, link: WeReadAnnotationLink): void {
    this.data.annotations[remoteId] = { ...link };
  }

  getAnnotation(remoteId: string): WeReadAnnotationLink | null {
    const link = this.data.annotations[remoteId];
    return link ? { ...link } : null;
  }

  toJSON(): WeReadLedgerData {
    return {
      version: 1,
      bindings: Object.fromEntries(
        Object.entries(this.data.bindings).map(([key, value]) => [
          key,
          { ...value },
        ]),
      ),
      annotations: Object.fromEntries(
        Object.entries(this.data.annotations).map(([key, value]) => [
          key,
          { ...value },
        ]),
      ),
    };
  }
}
