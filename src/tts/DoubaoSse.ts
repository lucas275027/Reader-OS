import { Buffer } from "node:buffer";

interface DoubaoSsePayload {
  code?: number;
  message?: string;
  data?: string | null;
}

export function parseDoubaoSse(text: string): Uint8Array {
  const chunks: Buffer[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue;
    const json = line.slice(5).trim();
    if (!json) continue;
    let payload: DoubaoSsePayload;
    try {
      payload = JSON.parse(json) as DoubaoSsePayload;
    } catch {
      continue;
    }
    const code = typeof payload.code === "number" ? payload.code : 0;
    if (code !== 0 && code !== 20_000_000) {
      throw new Error(
        payload.message ? `豆包语音返回错误：${payload.message}` : `豆包语音返回错误码 ${code}`,
      );
    }
    if (typeof payload.data === "string" && payload.data.length > 0) {
      chunks.push(Buffer.from(payload.data, "base64"));
    }
  }
  if (chunks.length === 0) {
    throw new Error("豆包语音没有返回音频");
  }
  return Buffer.concat(chunks);
}
