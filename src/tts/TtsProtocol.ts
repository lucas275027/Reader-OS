export const MAX_TTS_TEXT_LENGTH = 4_000;
const MAX_ID_LENGTH = 200;

export interface TtsSynthesizeRequest {
  type: "reader-center:tts-synthesize";
  requestId: string;
  sessionId: string;
  text: string;
  speechRate: number;
}

export interface TtsCancelRequest {
  type: "reader-center:tts-cancel";
  sessionId: string;
}

export interface TtsVoiceCatalogRequest {
  type: "reader-center:tts-voice-catalog-request";
}

export interface TtsSelectVoiceRequest {
  type: "reader-center:tts-select-voice";
  voiceId: string;
}

export type ReaderTtsRuntimeMessage =
  | TtsSynthesizeRequest
  | TtsCancelRequest
  | TtsVoiceCatalogRequest
  | TtsSelectVoiceRequest;

export interface TtsAudioHostMessage {
  type: "reader-center:tts-audio";
  requestId: string;
  sessionId: string;
  format: "mp3";
  audio: ArrayBuffer;
}

export interface TtsErrorHostMessage {
  type: "reader-center:tts-error";
  requestId: string;
  sessionId: string;
  message: string;
}

export interface TtsVoiceCatalogHostMessage {
  type: "reader-center:tts-voice-catalog";
  voices: Array<{ id: string; label: string; locale: string }>;
  selectedVoiceId: string | null;
  selectedVoiceLabel: string;
}

export interface TtsVoiceErrorHostMessage {
  type: "reader-center:tts-voice-error";
  message: string;
}

export type ReaderTtsHostMessage =
  | TtsAudioHostMessage
  | TtsErrorHostMessage
  | TtsVoiceCatalogHostMessage
  | TtsVoiceErrorHostMessage;

function boundedId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_ID_LENGTH
  );
}

export function parseReaderTtsRuntimeMessage(
  value: unknown,
): ReaderTtsRuntimeMessage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record.type === "reader-center:tts-voice-catalog-request") {
    return { type: "reader-center:tts-voice-catalog-request" };
  }
  if (record.type === "reader-center:tts-select-voice") {
    return boundedId(record.voiceId)
      ? { type: "reader-center:tts-select-voice", voiceId: record.voiceId }
      : null;
  }
  if (record.type === "reader-center:tts-cancel") {
    return boundedId(record.sessionId)
      ? { type: "reader-center:tts-cancel", sessionId: record.sessionId }
      : null;
  }
  if (record.type !== "reader-center:tts-synthesize") return null;
  if (
    !boundedId(record.requestId) ||
    !boundedId(record.sessionId) ||
    typeof record.text !== "string" ||
    record.text.trim().length === 0 ||
    record.text.length > MAX_TTS_TEXT_LENGTH ||
    !Number.isInteger(record.speechRate) ||
    (record.speechRate as number) < -50 ||
    (record.speechRate as number) > 100
  ) {
    return null;
  }
  return {
    type: "reader-center:tts-synthesize",
    requestId: record.requestId,
    sessionId: record.sessionId,
    text: record.text,
    speechRate: record.speechRate as number,
  };
}
