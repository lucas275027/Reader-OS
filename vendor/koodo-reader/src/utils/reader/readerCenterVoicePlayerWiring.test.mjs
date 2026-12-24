import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../../components/textToSpeech/component.tsx', import.meta.url), 'utf8');
const state = readFileSync(new URL('../../components/textToSpeech/interface.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('./readerCenterVoiceBridge.ts', import.meta.url), 'utf8');

test('expanded Reader player keeps Host Doubao voices primary and local voices collapsible', () => {
  assert.match(component, /readerCenterVoiceBridge\.requestCatalog\(\)/);
  assert.match(component, /reader-center-player-settings-title">豆包语音/);
  assert.match(component, /readerCenterVoiceCatalog\?\.voices\.map/);
  assert.match(component, /<details className="reader-center-player-local-voices">/);
  assert.match(component, /<summary>本机语音（\{this\.nativeVoices\.length\}）<\/summary>/);
  assert.match(component, /handleReaderCenterVoiceChange/);
  assert.match(state, /readerCenterVoiceCatalog/);
});

test('Koodo never hardcodes Doubao speaker ids', () => {
  assert.doesNotMatch(component, /_uranus_bigtts/);
  assert.doesNotMatch(bridge, /_uranus_bigtts/);
});

test('playback metadata uses the human-readable Host-selected Doubao label', () => {
  assert.match(component, /readerCenterVoiceCatalog\?\.selectedVoiceLabel/);
});
