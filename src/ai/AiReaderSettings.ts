export const AI_READER_API_KEY_SECRET_ID = "reader-center-ai-reader-api-key";

export interface AiReaderSettings {
  endpoint: string;
  model: string;
}

export const DEFAULT_AI_READER_SETTINGS: Readonly<AiReaderSettings> = Object.freeze({
  endpoint: "https://api.openai.com/v1",
  model: "",
});

interface SecretStorage {
  getSecret(id: string): string | null;
  setSecret(id: string, secret: string): void;
}

function safeEndpoint(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2_000) return null;
  try {
    const url = new URL(value.trim());
    const local = url.hostname === "127.0.0.1" || url.hostname === "localhost";
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
      return null;
    }
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function loadAiReaderSettings(data: unknown): AiReaderSettings {
  const value =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>).aiReader
      : null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_AI_READER_SETTINGS };
  }
  const record = value as Record<string, unknown>;
  const model = typeof record.model === "string" ? record.model.trim() : "";
  return {
    endpoint: safeEndpoint(record.endpoint) ?? DEFAULT_AI_READER_SETTINGS.endpoint,
    model: model.length <= 300 ? model : "",
  };
}

export function aiReaderNeedsApiKey(endpoint: URL): boolean {
  return endpoint.hostname === "api.deepseek.com" || endpoint.hostname === "api.openai.com";
}

export class AiReaderCredentialStore {
  constructor(private readonly storage: SecretStorage) {}

  getApiKey(): string | null {
    return this.storage.getSecret(AI_READER_API_KEY_SECRET_ID)?.trim() || null;
  }

  setApiKey(value: string): void {
    this.storage.setSecret(AI_READER_API_KEY_SECRET_ID, value.trim());
  }
}
