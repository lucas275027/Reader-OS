export interface DoubaoVoiceCatalogEntry {
  id: string;
  label: string;
  locale: string;
  speaker: string;
}

export interface ReaderTtsVoiceOption {
  id: string;
  label: string;
  locale: string;
}

export interface ReaderTtsVoiceCatalogSnapshot {
  voices: ReaderTtsVoiceOption[];
  selectedVoiceId: string | null;
  selectedVoiceLabel: string;
}

export const DOUBAO_VOICE_CATALOG: ReadonlyArray<DoubaoVoiceCatalogEntry> =
  Object.freeze([
    Object.freeze({
      id: "vivi-2",
      label: "Vivi 2.0",
      locale: "zh-CN",
      speaker: "zh_female_vv_uranus_bigtts",
    }),
    Object.freeze({
      id: "xiaohe-2",
      label: "小何 2.0",
      locale: "zh-CN",
      speaker: "zh_female_xiaohe_uranus_bigtts",
    }),
    Object.freeze({
      id: "xiaotian-2",
      label: "小天 2.0",
      locale: "zh-CN",
      speaker: "zh_male_taocheng_uranus_bigtts",
    }),
    Object.freeze({
      id: "yunzhou-2",
      label: "云舟 2.0",
      locale: "zh-CN",
      speaker: "zh_male_m191_uranus_bigtts",
    }),
  ]);

export function resolveDoubaoSpeaker(
  voiceId: string,
  voices: ReadonlyArray<DoubaoVoiceCatalogEntry> = DOUBAO_VOICE_CATALOG,
): string | null {
  return voices.find((voice) => voice.id === voiceId)?.speaker ?? null;
}

export function getDoubaoVoiceCatalogSnapshot(
  speaker: string,
  voices: ReadonlyArray<DoubaoVoiceCatalogEntry> = DOUBAO_VOICE_CATALOG,
): ReaderTtsVoiceCatalogSnapshot {
  const selected = voices.find((voice) => voice.speaker === speaker);
  return {
    voices: voices.map(({ id, label, locale }) => ({
      id,
      label,
      locale,
    })),
    selectedVoiceId: selected?.id ?? null,
    selectedVoiceLabel: selected?.label ?? "自定义豆包音色",
  };
}
