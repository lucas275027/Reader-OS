import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../../components/textToSpeech/component.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../components/textToSpeech/textToSpeech.css', import.meta.url), 'utf8');

test('expanded player keeps the long macOS voice catalog collapsed by default', () => {
  assert.match(component, /className="reader-center-player-local-voices"/);
  assert.match(component, /<summary>\s*本机语音（\{this\.nativeVoices\.length\}）\s*<\/summary>/);
  assert.match(component, /className="reader-center-player-local-voice-list"/);
  assert.match(component, /size=\{Math\.min\(8,/);
  assert.doesNotMatch(component, /<optgroup label="本机语音">\s*\{this\.nativeVoices\.map/);
  assert.match(css, /\.reader-center-player-local-voices/);
});

test('collapsed voice row shows only the current voice label until settings are expanded', () => {
  assert.match(component, /getReaderCenterVoiceLabel/);
  assert.match(component, /toggleReaderCenterSettingsPanel\("voice"\)/);
  assert.match(component, /activeSettingsPanel === "voice"/);
  assert.doesNotMatch(component, /<optgroup label="当前本机语音">/);
});
