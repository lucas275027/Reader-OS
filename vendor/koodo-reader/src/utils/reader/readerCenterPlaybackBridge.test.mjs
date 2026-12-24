import test from "node:test";
import assert from "node:assert/strict";
import { ReaderCenterPlaybackBridge } from "./readerCenterPlaybackBridge.ts";

const metadata = {
  bookKey: "book-1",
  bookTitle: "真实需求",
  chapterTitle: "",
  locator: null,
  voiceLabel: "豆包语音 · 高品质",
  speed: 1,
  stopRule: { type: "continuous" },
};

function runtime() {
  const messages = [];
  const parent = { postMessage(message, targetOrigin) { messages.push([message, targetOrigin]); } };
  const self = {};
  return { window: { parent, self }, parent, self, messages };
}

test("playback bridge keeps one session id across playing and paused states", () => {
  const { window, messages } = runtime();
  let next = 0;
  const bridge = new ReaderCenterPlaybackBridge({
    runtimeWindow: window,
    createId: () => `playback-${++next}`,
    now: (() => { let value = 100; return () => value++; })(),
  });

  bridge.publish("playing", metadata);
  bridge.publish("paused", metadata);

  assert.equal(messages.length, 2);
  assert.equal(messages[0][0].sessionId, "playback-1");
  assert.equal(messages[1][0].sessionId, "playback-1");
  assert.equal(messages[0][0].state, "playing");
  assert.equal(messages[1][0].state, "paused");
  assert.equal(messages[0][0].startedAt, messages[1][0].startedAt);
  assert.equal(messages[0][1], "*");
});

test("ended releases the session so the next playback gets a new id", () => {
  const { window, messages } = runtime();
  let next = 0;
  const bridge = new ReaderCenterPlaybackBridge({
    runtimeWindow: window,
    createId: () => `playback-${++next}`,
    now: () => 100,
  });

  bridge.publish("playing", metadata);
  bridge.end("user");
  bridge.publish("playing", metadata);

  assert.deepEqual(messages.map(([message]) => message.type), [
    "reader-center:tts-playback-state",
    "reader-center:tts-playback-ended",
    "reader-center:tts-playback-state",
  ]);
  assert.equal(messages[0][0].sessionId, "playback-1");
  assert.equal(messages[1][0].sessionId, "playback-1");
  assert.equal(messages[2][0].sessionId, "playback-2");
});

test("standalone Koodo does not publish Reader Center playback messages", () => {
  const messages = [];
  const self = { postMessage(message) { messages.push(message); } };
  const bridge = new ReaderCenterPlaybackBridge({
    runtimeWindow: { parent: self, self },
    createId: () => "playback-1",
    now: () => 100,
  });

  bridge.publish("playing", metadata);
  bridge.end("user");

  assert.deepEqual(messages, []);
});

test("playback bridge notifies local controls about playback state changes", () => {
  const { window } = runtime();
  const bridge = new ReaderCenterPlaybackBridge({
    runtimeWindow: window,
    createId: () => "playback-1",
    now: () => 100,
  });
  const states = [];
  const unsubscribe = bridge.subscribe((state) => states.push(state));

  bridge.publish("playing", metadata);
  bridge.publish("paused", metadata);
  bridge.end("user");
  unsubscribe();
  bridge.publish("recovering", metadata);

  assert.deepEqual(states, ["playing", "paused", "idle"]);
  assert.equal(bridge.getState(), "recovering");
});
