import {
  DOUBAO_VOICE_CATALOG,
  type DoubaoVoiceCatalogEntry,
} from "./DoubaoVoiceCatalog.ts";

export const DOUBAO_TTS_API_KEY_SECRET_ID = "reader-center-doubao-tts-api-key";

export interface DoubaoTtsSettings {
  enabled: boolean;
  speaker: string;
  resourceId: string;
  cacheEnabled: boolean;
  voices: DoubaoVoiceCatalogEntry[];
}

export const DEFAULT_DOUBAO_TTS_SETTINGS: Readonly<DoubaoTtsSettings> =
  Object.freeze({
    enabled: false,
    speaker: "zh_female_vv_uranus_bigtts",
    resourceId: "seed-tts-2.0",
    cacheEnabled: true,
    voices: DOUBAO_VOICE_CATALOG.map((voice) => ({ ...voice })),
  });

export interface DoubaoSecretStorage {
  getSecret(id: string): string | null;
  setSecret(id: string, secret: string): void;
}

function boundedSetting(value: unknown, maximumLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maximumLength ? trimmed : null;
}

function voiceIdForSpeaker(speaker: string): string {
  let hash = 2166136261;
  for (const character of speaker) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `custom-${(hash >>> 0).toString(36)}`;
}

function loadVoiceCatalog(value: unknown): DoubaoVoiceCatalogEntry[] {
  if (!Array.isArray(value)) {
    return DOUBAO_VOICE_CATALOG.map((voice) => ({ ...voice }));
  }
  const voices: DoubaoVoiceCatalogEntry[] = [];
  const ids = new Set<string>();
  const speakers = new Set<string>();
  for (const item of value.slice(0, 30)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const id = boundedSetting(record.id, 200);
    const label = boundedSetting(record.label, 80);
    const speaker = boundedSetting(record.speaker, 200);
    const locale = boundedSetting(record.locale, 30) ?? "zh-CN";
    if (!id || !label || !speaker || ids.has(id) || speakers.has(speaker)) {
      continue;
    }
    ids.add(id);
    speakers.add(speaker);
    voices.push({ id, label, speaker, locale });
  }
  return voices.length
    ? voices
    : DOUBAO_VOICE_CATALOG.map((voice) => ({ ...voice }));
}

export function loadDoubaoTtsSettings(data: unknown): DoubaoTtsSettings {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ...DEFAULT_DOUBAO_TTS_SETTINGS };
  }
  const value = (data as Record<string, unknown>).doubaoTts;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_DOUBAO_TTS_SETTINGS };
  }
  const record = value as Record<string, unknown>;
  const speaker =
    boundedSetting(record.speaker, 200) ?? DEFAULT_DOUBAO_TTS_SETTINGS.speaker;
  const voices = loadVoiceCatalog(record.voices);
  if (!voices.some((voice) => voice.speaker === speaker)) {
    voices.push({
      id: voiceIdForSpeaker(speaker),
      label: "自定义音色",
      locale: "zh-CN",
      speaker,
    });
  }
  return {
    enabled: record.enabled === true,
    speaker,
    resourceId:
      boundedSetting(record.resourceId, 200) ??
      DEFAULT_DOUBAO_TTS_SETTINGS.resourceId,
    cacheEnabled:
      typeof record.cacheEnabled === "boolean"
        ? record.cacheEnabled
        : DEFAULT_DOUBAO_TTS_SETTINGS.cacheEnabled,
    voices,
  };
}

export class DoubaoTtsCredentialStore {
  private readonly storage: DoubaoSecretStorage;

  constructor(storage: DoubaoSecretStorage) {
    this.storage = storage;
  }

  getApiKey(): string | null {
    const value = this.storage.getSecret(DOUBAO_TTS_API_KEY_SECRET_ID)?.trim();
    return value || null;
  }

  setApiKey(value: string): void {
    this.storage.setSecret(DOUBAO_TTS_API_KEY_SECRET_ID, value.trim());
  }
}
