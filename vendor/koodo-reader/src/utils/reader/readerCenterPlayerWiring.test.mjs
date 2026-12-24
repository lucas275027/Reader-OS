import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../../components/textToSpeech/component.tsx", import.meta.url), "utf8");
const dialog = readFileSync(new URL("../../components/dialogs/speechDialog/component.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../components/textToSpeech/textToSpeech.css", import.meta.url), "utf8");
const settings = readFileSync(new URL("./readerCenterPlayerSettings.ts", import.meta.url), "utf8");

test("Reader player publishes the selected stop rule and preserves explicit ended reasons", () => {
  assert.match(component, /stopRule:\s*this\.state\.stopRule/);
  assert.match(component, /handleStop\s*=\s*async\s*\(reason/);
  assert.match(component, /readerCenterPlaybackBridge\.end\(this\.playbackEndReason\)/);
  assert.match(component, /getReaderCenterStopReason/);
});

test("Reader player offers continuous, page group, chapter and 15 30 60 90 minute stop choices", () => {
  for (const value of ["continuous", "page-group", "chapter", "timer-15", "timer-30", "timer-60", "timer-90"]) {
    assert.ok(settings.includes(`value: "${value}"`));
  }
  assert.match(component, /READER_CENTER_STOP_OPTIONS\.map/);
});

test("speech dialog has a bottom-center compact mode and an expandable full mode", () => {
  assert.match(dialog, /isPlayerExpanded/);
  assert.match(dialog, /reader-center-speech-dialog-compact/);
  assert.match(dialog, /reader-center-speech-dialog-expanded/);
  assert.match(component, /reader-center-player-compact/);
  assert.match(component, /reader-center-player-full/);
  assert.match(component, /focusReaderCenterPlayback/);
  assert.match(css, /\.reader-center-player-compact/);
  assert.match(css, /\.reader-center-player-full/);
});

test("technical cache and online-quality copy is removed from the main player", () => {
  assert.doesNotMatch(component, /豆包语音 · 在线高品质/);
  assert.doesNotMatch(component, /音色由 Lucas Reader OS 设置管理 · 本地缓存/);
});

test("legacy voice selector keeps a derived visible voice option list after Reader Center settings are streamlined", () => {
  assert.match(component, /const\s+visibleVoiceOptions\s*=\s*isDoubaoMode/);
  assert.match(component, /visibleVoiceOptions\.map/);
});
