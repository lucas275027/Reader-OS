import test from 'node:test';
import assert from 'node:assert/strict';
import { ReaderCenterVoiceBridge } from './readerCenterVoiceBridge.ts';

function createRuntime() {
  const messages = [];
  const listeners = new Set();
  const parent = { postMessage(message) { messages.push(message); } };
  const runtime = {
    parent,
    self: {},
    addEventListener(type, listener) { if (type === 'message') listeners.add(listener); },
    removeEventListener(type, listener) { if (type === 'message') listeners.delete(listener); },
  };
  return {
    runtime,
    parent,
    messages,
    emit(data) {
      const event = { source: parent, data };
      for (const listener of [...listeners]) listener(event);
    },
  };
}

test('requests Host voice catalog and publishes validated catalog snapshots', () => {
  const env = createRuntime();
  const bridge = new ReaderCenterVoiceBridge({ runtimeWindow: env.runtime });
  const snapshots = [];
  bridge.subscribe((catalog) => snapshots.push(catalog));
  bridge.requestCatalog();
  assert.deepEqual(env.messages, [{ type: 'reader-center:tts-voice-catalog-request' }]);
  env.emit({
    type: 'reader-center:tts-voice-catalog',
    voices: [{ id: 'vivi-2', label: 'Vivi 2.0', locale: 'zh-CN' }],
    selectedVoiceId: 'vivi-2',
    selectedVoiceLabel: 'Vivi 2.0',
  });
  assert.equal(snapshots.at(-1).selectedVoiceLabel, 'Vivi 2.0');
});

test('selects a Host voice by opaque id and never needs a speaker id', async () => {
  const env = createRuntime();
  const bridge = new ReaderCenterVoiceBridge({ runtimeWindow: env.runtime });
  const selected = bridge.selectVoice('xiaotian-2');
  assert.deepEqual(env.messages, [
    { type: 'reader-center:tts-select-voice', voiceId: 'xiaotian-2' },
  ]);
  env.emit({
    type: 'reader-center:tts-voice-catalog',
    voices: [{ id: 'xiaotian-2', label: '小天 2.0', locale: 'zh-CN' }],
    selectedVoiceId: 'xiaotian-2',
    selectedVoiceLabel: '小天 2.0',
  });
  assert.equal((await selected).selectedVoiceLabel, '小天 2.0');
});

test('ignores malformed catalogs and surfaces Host errors', () => {
  const env = createRuntime();
  const bridge = new ReaderCenterVoiceBridge({ runtimeWindow: env.runtime });
  const catalogs = [];
  const errors = [];
  bridge.subscribe((catalog) => catalogs.push(catalog), (message) => errors.push(message));
  env.emit({ type: 'reader-center:tts-voice-catalog', voices: [{ id: '', label: 'bad', locale: 'zh-CN' }], selectedVoiceId: null, selectedVoiceLabel: 'x' });
  env.emit({ type: 'reader-center:tts-voice-error', message: '切换失败' });
  assert.deepEqual(catalogs, []);
  assert.deepEqual(errors, ['切换失败']);
});
