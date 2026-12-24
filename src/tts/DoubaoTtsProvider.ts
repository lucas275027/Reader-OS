import { Buffer } from "node:buffer";
import type { DoubaoTtsSettings } from "./DoubaoTtsSettings.ts";
import { getDoubaoVoiceCatalogSnapshot, resolveDoubaoSpeaker, type ReaderTtsVoiceCatalogSnapshot } from "./DoubaoVoiceCatalog.ts";
import { parseDoubaoSse } from "./DoubaoSse.ts";
import type { TtsAudioResult, TtsProvider, TtsSynthesisInput } from "./TtsProvider.ts";

export const DOUBAO_TTS_ENDPOINT =
  "https://openspeech.bytedance.com/api/v3/tts/unidirectional/sse";

export interface DoubaoHttpRequest {
  url: string;
  method: "POST";
  headers: Record<string, string>;
  body: string;
}

export interface DoubaoHttpResponse {
  status: number;
  text: string;
}

export interface DoubaoTtsProviderOptions {
  getApiKey: () => string | null;
  getSettings: () => DoubaoTtsSettings;
  setSpeaker?: (speaker: string) => Promise<void>;
  request: (request: DoubaoHttpRequest) => Promise<DoubaoHttpResponse>;
  requestId?: () => string;
}

function safeErrorMessage(error: unknown, apiKey: string): string {
  const message = error instanceof Error ? error.message : String(error);
  return apiKey ? message.split(apiKey).join("[已隐藏]") : message;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = Buffer.from(bytes);
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

export class DoubaoTtsProvider implements TtsProvider {
  private readonly options: DoubaoTtsProviderOptions;

  constructor(options: DoubaoTtsProviderOptions) {
    this.options = options;
  }

  getVoiceCatalog(): ReaderTtsVoiceCatalogSnapshot {
    const settings = this.options.getSettings();
    return getDoubaoVoiceCatalogSnapshot(settings.speaker, settings.voices);
  }

  async selectVoice(voiceId: string): Promise<ReaderTtsVoiceCatalogSnapshot> {
    const speaker = resolveDoubaoSpeaker(
      voiceId,
      this.options.getSettings().voices,
    );
    if (!speaker) {
      throw new Error("未知的豆包音色");
    }
    if (!this.options.setSpeaker) {
      throw new Error("豆包音色设置不可用");
    }
    await this.options.setSpeaker(speaker);
    return this.getVoiceCatalog();
  }

  async synthesize(input: TtsSynthesisInput): Promise<TtsAudioResult> {
    const settings = this.options.getSettings();
    if (!settings.enabled) {
      throw new Error("请先在 Lucas Reader OS 设置中启用豆包语音");
    }
    const apiKey = this.options.getApiKey()?.trim();
    if (!apiKey) {
      throw new Error("请先在 Lucas Reader OS 设置中填写豆包语音 API Key");
    }
    const requestId = this.options.requestId?.() ?? crypto.randomUUID();
    const additions = JSON.stringify({
      post_process: { pitch: 0 },
      disable_markdown_filter: true,
      enable_latex_tn: false,
      latex_parser: "v2",
    });
    const body = JSON.stringify({
      user: { uid: "lucas-reader-os" },
      req_params: {
        text: input.text.trim(),
        speaker: settings.speaker,
        sample_rate: 24_000,
        audio_params: {
          format: "mp3",
          speech_rate: input.speechRate,
          loudness_rate: 0,
          bit_rate: 64_000,
        },
        additions,
      },
    });

    try {
      const response = await this.options.request({
        url: DOUBAO_TTS_ENDPOINT,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": apiKey,
          "X-Api-Resource-Id": settings.resourceId,
          "X-Api-Request-Id": requestId,
        },
        body,
      });
      if (response.status < 200 || response.status >= 300) {
        const detail = response.text.trim().slice(0, 1_000);
        throw new Error(
          detail
            ? `豆包语音 HTTP ${response.status}：${detail}`
            : `豆包语音 HTTP ${response.status}`,
        );
      }
      const audio = parseDoubaoSse(response.text);
      return { audio: toArrayBuffer(audio), format: "mp3" };
    } catch (error) {
      throw new Error(`豆包语音请求失败：${safeErrorMessage(error, apiKey)}`);
    }
  }
}
