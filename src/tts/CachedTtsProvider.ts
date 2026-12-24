import type { TtsProvider, TtsSynthesisInput, TtsAudioResult } from "./TtsProvider.ts";
import type { ReaderTtsVoiceCatalogSnapshot } from "./DoubaoVoiceCatalog.ts";
import {
  createTtsCacheKey,
  type TtsAudioCache,
  type TtsCacheKeyParameters,
} from "./TtsAudioCache.ts";

export interface CachedTtsProviderOptions {
  upstream: TtsProvider;
  cache: TtsAudioCache;
  getCacheEnabled: () => boolean;
  getKeyParameters: (input: TtsSynthesisInput) => TtsCacheKeyParameters;
}

export class CachedTtsProvider implements TtsProvider {
  private readonly options: CachedTtsProviderOptions;

  constructor(options: CachedTtsProviderOptions) {
    this.options = options;
  }

  getVoiceCatalog(): ReaderTtsVoiceCatalogSnapshot {
    if (!this.options.upstream.getVoiceCatalog) {
      throw new Error("TTS voice catalog is unavailable");
    }
    return this.options.upstream.getVoiceCatalog();
  }

  async selectVoice(voiceId: string): Promise<ReaderTtsVoiceCatalogSnapshot> {
    if (!this.options.upstream.selectVoice) {
      throw new Error("TTS voice selection is unavailable");
    }
    return this.options.upstream.selectVoice(voiceId);
  }

  async synthesize(input: TtsSynthesisInput): Promise<TtsAudioResult> {
    if (!this.options.getCacheEnabled()) {
      return this.options.upstream.synthesize(input);
    }
    const key = createTtsCacheKey(this.options.getKeyParameters(input));
    const cached = await this.options.cache.get(key);
    if (cached) return { audio: cached, format: "mp3" };
    const result = await this.options.upstream.synthesize(input);
    await this.options.cache.put(key, result.audio);
    return result;
  }
}
