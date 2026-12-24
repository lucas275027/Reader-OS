import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../components/textToSpeech/component.tsx", import.meta.url), "utf8");

test("TextToSpeech binds Reader Center playback controls for its lifetime", () => {
  assert.match(source, /setControlHandler\(\s*this\.handleReaderCenterPlaybackControl/);
  assert.match(source, /setControlHandler\(null\)/);
  assert.match(source, /focusReaderCenterPlayback/);
});

test("TextToSpeech publishes locator updates from custom and system segment starts", () => {
  const matches = source.match(/updateReaderCenterPlaybackLocator\(index\)/g) || [];
  assert.ok(matches.length >= 2);
  assert.match(source, /buildReaderCenterPlaybackLocator/);
});
