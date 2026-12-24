export const AI_TAG_API_KEY_SECRET_ID = "reader-center-ai-tag-api-key";

export interface AiTagSettings {
  endpoint: string;
  model: string;
  compatibilityMode: boolean;
}

export const DEFAULT_AI_TAG_SETTINGS: Readonly<AiTagSettings> = Object.freeze({
  endpoint: "https://api.openai.com/v1",
  model: "",
  compatibilityMode: false,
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

export function loadAiTagSettings(data: unknown): AiTagSettings {
  const value =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>).aiTags
      : null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_AI_TAG_SETTINGS };
  }
  const record = value as Record<string, unknown>;
  const model = typeof record.model === "string" ? record.model.trim() : "";
  return {
    endpoint: safeEndpoint(record.endpoint) ?? DEFAULT_AI_TAG_SETTINGS.endpoint,
    model: model.length <= 300 ? model : "",
    compatibilityMode: record.compatibilityMode === true,
  };
}

export class AiTagCredentialStore {
  constructor(private readonly storage: SecretStorage) {}

  getApiKey(): string | null {
    return this.storage.getSecret(AI_TAG_API_KEY_SECRET_ID)?.trim() || null;
  }

  setApiKey(value: string): void {
    this.storage.setSecret(AI_TAG_API_KEY_SECRET_ID, value.trim());
  }
}
