import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = resolve(projectRoot, "patches", "koodo-reader-v4-baseline.json");
const outputRoot = resolve(projectRoot, ".generated", "koodo-reader-v4-patches");

function expectedPartNames(count) {
  return Array.from({ length: count }, (_, index) => `part${String(index + 1).padStart(3, "0")}.b64`);
}

function splitMboxPatchSeries(text) {
  const marker = /^From [0-9a-f]{40} Mon Sep 17 00:00:00 2001\r?$/gm;
  const starts = [];
  for (let match = marker.exec(text); match; match = marker.exec(text)) starts.push(match.index);
  if (starts.length === 0) throw new Error("Reader V4 bundle does not contain git format-patch messages.");
  return starts.map((start, index) => text.slice(start, starts[index + 1] ?? text.length));
}

export function getReaderV4PatchBaselineManifest() {
  return JSON.parse(readFileSync(manifestPath, "utf8"));
}

export function decodeReaderV4PatchPayload(encoded, expectedSha256) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded) || !encoded) {
    throw new Error("Invalid Reader V4 base64 payload.");
  }
  const compressed = Buffer.from(encoded, "base64");
  const actual = createHash("sha256").update(compressed).digest("hex");
  if (actual !== expectedSha256) throw new Error("Reader V4 payload checksum mismatch.");
  return gunzipSync(compressed).toString("utf8");
}

export function materializeKoodoReaderV4Patches({ includeFixes = false } = {}) {
  const manifest = getReaderV4PatchBaselineManifest();
  if (manifest.schema !== "reader-os.koodo-patch-baseline.v4") throw new Error(`Unsupported Koodo patch baseline schema: ${manifest.schema}`);
  if (manifest.logicalPatchCount !== 5) throw new Error("Reader V4 baseline must contain exactly five logical patches.");
  const partsRoot = resolve(projectRoot, manifest.partsDirectory);
  if (!existsSync(partsRoot)) throw new Error(`Reader V4 payload directory is missing: ${partsRoot}`);
  const actual = readdirSync(partsRoot).filter((name) => name.endsWith(".b64")).sort();
  const expected = expectedPartNames(manifest.payloadPartCount);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Reader V4 payload parts mismatch: expected ${expected.length}, found ${actual.length}.`);
  const encoded = actual.map((name) => readFileSync(resolve(partsRoot, name), "ascii").replace(/\s+/g, "")).join("");
  let payload;
  try {
    payload = decodeReaderV4PatchPayload(encoded, manifest.payloadSha256);
  } catch (error) {
    throw new Error(`Reader V4 patch bundle could not be decoded: ${error instanceof Error ? error.message : String(error)}`);
  }
  const patches = splitMboxPatchSeries(payload);
  if (patches.length !== manifest.logicalPatchCount) throw new Error(`Reader V4 bundle materialized ${patches.length} patches; expected ${manifest.logicalPatchCount}.`);
  rmSync(outputRoot, { recursive: true, force: true });
  mkdirSync(outputRoot, { recursive: true });
  const paths = patches.map((text, index) => {
    const path = resolve(outputRoot, `${String(index + 1).padStart(4, "0")}-reader-v4-consolidated.patch`);
    writeFileSync(path, text, "utf8");
    return path;
  });
  if (includeFixes) {
    const fixesRoot = resolve(projectRoot, "patches", "koodo-reader-fixes");
    if (existsSync(fixesRoot)) {
      paths.push(...readdirSync(fixesRoot).filter((name) => /^\d{4}-.+\.patch$/.test(name)).sort().map((name) => resolve(fixesRoot, name)));
    }
  }
  return paths;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const paths = materializeKoodoReaderV4Patches();
  console.log(`Materialized ${paths.length} Reader V4 Koodo patches.`);
}
