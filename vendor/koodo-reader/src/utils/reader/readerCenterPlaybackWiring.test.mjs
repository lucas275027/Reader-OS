import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(
  new URL("../../components/textToSpeech/component.tsx", import.meta.url),
  "utf8"
);

test("TextToSpeech publishes Reader Center playback lifecycle transitions", () => {
  assert.match(component, /readerCenterPlaybackBridge/);
  assert.match(component, /getReaderCenterPlaybackState/);
  assert.match(component, /if \(this\.state\.playbackError\) return "error"/);
  assert.match(component, /if \(this\.state\.isRecovering\) return "recovering"/);
  assert.match(component, /this\.state\.isPaused \? "paused" : "playing"/);
  assert.match(component, /readerCenterPlaybackBridge\.end\(this\.playbackEndReason\)/);
  assert.match(component, /readerCenterPlaybackBridge\.dispose\(\)/);
});

test("playback metadata remains provider-neutral and locator-ready", () => {
  assert.match(component, /bookKey:\s*this\.props\.currentBook\?\.key/);
  assert.match(component, /bookTitle:\s*this\.props\.currentBook\?\.name/);
  assert.match(component, /locator:\s*this\.playbackLocator/);
  assert.match(component, /buildReaderCenterPlaybackLocator/);
  assert.match(component, /stopRule:\s*this\.state\.stopRule/);
  assert.match(component, /voiceLabel/);
});
