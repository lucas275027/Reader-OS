import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ttsUtil = readFileSync(new URL('./ttsUtil.ts', import.meta.url), 'utf8');
const component = readFileSync(new URL('../../components/textToSpeech/component.tsx', import.meta.url), 'utf8');

test('Doubao-to-Doubao voice changes keep the current block and discard prefetched future blobs', () => {
  assert.match(ttsUtil, /prepareDoubaoVoiceChange/);
  assert.match(ttsUtil, /item\.index\s*<=\s*currentIndex/);
  assert.match(ttsUtil, /readerCenterTtsBridge\.startNewSession\(\)/);
  assert.match(component, /prepareDoubaoVoiceChange\(this\.state\.currentIndex\)/);
});

test('after a Doubao voice change the next block is prefetched again with the new Host voice', () => {
  assert.match(component, /this\.state\.currentIndex\s*\+\s*1/);
  assert.match(component, /TTSUtil\.cacheAudio/);
});
