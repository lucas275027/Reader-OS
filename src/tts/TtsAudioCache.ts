import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface TtsCacheKeyParameters {
  provider: string;
  resourceId: string;
  speaker: string;
  speechRate: number;
  text: string;
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function createTtsCacheKey(parameters: TtsCacheKeyParameters): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        provider: parameters.provider,
        resourceId: parameters.resourceId,
        speaker: parameters.speaker,
        speechRate: parameters.speechRate,
        text: normalizeText(parameters.text),
      }),
    )
    .digest("hex");
}

export class TtsAudioCache {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  private pathFor(key: string): string {
    if (!/^[a-f0-9]{64}$/u.test(key)) {
      throw new Error("无效的朗读缓存键");
    }
    return join(this.root, `${key}.mp3`);
  }

  async get(key: string): Promise<ArrayBuffer | null> {
    try {
      const data = await readFile(this.pathFor(key));
      if (data.byteLength === 0) return null;
      return data.buffer.slice(
        data.byteOffset,
        data.byteOffset + data.byteLength,
      ) as ArrayBuffer;
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code ?? "")
          : "";
      if (code === "ENOENT") return null;
      throw error;
    }
  }

  async put(key: string, audio: ArrayBuffer): Promise<void> {
    if (audio.byteLength === 0) return;
    await mkdir(this.root, { recursive: true });
    await writeFile(this.pathFor(key), new Uint8Array(audio));
  }

  async clear(): Promise<void> {
    await rm(this.root, { recursive: true, force: true });
  }
}
