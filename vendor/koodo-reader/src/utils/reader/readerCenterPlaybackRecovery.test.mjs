import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../../components/textToSpeech/component.tsx', import.meta.url), 'utf8');
const state = readFileSync(new URL('../../components/textToSpeech/interface.tsx', import.meta.url), 'utf8');
const ttsUtil = readFileSync(new URL('./ttsUtil.ts', import.meta.url), 'utf8');

test('audio failures preserve the active playback session and expose error state', () => {
  assert.match(state, /playbackError:\s*string\s*\|\s*null/);
  assert.match(state, /isRecovering:\s*boolean/);
  assert.match(component, /handleReaderCenterPlaybackError/);
  assert.match(component, /publishReaderCenterPlaybackState\("error"\)|getReaderCenterPlaybackState/);
  assert.doesNotMatch(component, /if \(result === \"error\"\)[\\s\\S]{0,220}isAudioOn:\s*false/);
  assert.doesNotMatch(component, /if \(res === \"error\"\)[\\s\\S]{0,220}isAudioOn:\s*false/);
});

test('retry keeps the current semantic block and restarts only recoverable audio state', () => {
  assert.match(component, /retryReaderCenterPlayback/);
  assert.match(component, /this\.state\.currentIndex/);
  assert.match(ttsUtil, /prepareAudioRecovery/);
  assert.match(ttsUtil, /item\.index\s*<\s*currentIndex/);
  assert.match(ttsUtil, /readerCenterTtsBridge\.startNewSession\(\)/);
  assert.match(component, /"recovering"/);
});

test('compact and expanded Reader players offer retry without ending playback', () => {
  assert.match(component, /reader-center-player-error/);
  assert.match(component, />重试</);
  assert.ok((component.match(/else if \(this\.state\.playbackError\) this\.retryReaderCenterPlayback\(\)/g) || []).length >= 2);
});
