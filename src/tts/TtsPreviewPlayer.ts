export interface TtsPreviewAudio {
  addEventListener(type: "ended" | "error", listener: () => void): void;
  removeEventListener(type: "ended" | "error", listener: () => void): void;
  play(): Promise<void> | void;
}

export interface TtsPreviewPlayerOptions {
  createObjectUrl?: (blob: Blob) => string;
  revokeObjectUrl?: (url: string) => void;
  createAudio?: (url: string) => TtsPreviewAudio;
}

export async function playTtsPreview(
  audioBytes: ArrayBuffer,
  options: TtsPreviewPlayerOptions = {},
): Promise<void> {
  if (audioBytes.byteLength === 0) {
    throw new Error("豆包语音试听没有返回音频");
  }
  const createObjectUrl = options.createObjectUrl ?? ((blob) => URL.createObjectURL(blob));
  const revokeObjectUrl = options.revokeObjectUrl ?? ((url) => URL.revokeObjectURL(url));
  const createAudio =
    options.createAudio ?? ((url) => new Audio(url) as unknown as TtsPreviewAudio);
  const url = createObjectUrl(new Blob([audioBytes], { type: "audio/mpeg" }));
  const audio = createAudio(url);

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        audio.removeEventListener("ended", onEnded);
        audio.removeEventListener("error", onError);
      };
      const settle = (callback: () => void) => {
        if (settled) return;
        settled = true;
        cleanup();
        callback();
      };
      const onEnded = () => settle(resolve);
      const onError = () =>
        settle(() => reject(new Error("豆包语音试听播放失败")));
      audio.addEventListener("ended", onEnded);
      audio.addEventListener("error", onError);
      Promise.resolve(audio.play()).catch((error) =>
        settle(() => reject(error)),
      );
    });
  } finally {
    revokeObjectUrl(url);
  }
}
