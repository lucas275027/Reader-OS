import type { ReaderTtsVoiceCatalogSnapshot } from "./DoubaoVoiceCatalog.ts";

export interface TtsSynthesisInput {
  text: string;
  speechRate: number;
  sessionId: string;
}

export interface TtsAudioResult {
  audio: ArrayBuffer;
  format: "mp3";
}

export interface TtsProvider {
  synthesize(input: TtsSynthesisInput): Promise<TtsAudioResult>;
  getVoiceCatalog?(): ReaderTtsVoiceCatalogSnapshot;
  selectVoice?(voiceId: string): Promise<ReaderTtsVoiceCatalogSnapshot>;
}
