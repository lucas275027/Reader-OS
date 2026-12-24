import test from "node:test";
import assert from "node:assert/strict";
import { ReaderCenterPlaybackBridge } from "./readerCenterPlaybackBridge.ts";

function runtime() {
  const listeners = new Set();
  const posted = [];
  const parent = { postMessage(message, targetOrigin) { posted.push([message, targetOrigin]); } };
  const self = {};
  return {
    window: {
      parent,
      self,
      addEventListener(type, listener) { if (type === "message") listeners.add(listener); },
      removeEventListener(type, listener) { if (type === "message") listeners.delete(listener); },
    },
    parent,
    posted,
    emit(data, source = parent) {
      for (const listener of listeners) listener({ data, source });
    },
    listenerCount() { return listeners.size; },
  };
}

const metadata = {
  bookKey: "book-1",
  bookTitle: "真实需求",
  chapterTitle: "第一章",
  locator: {
    bookKey: "book-1",
    chapterIndex: 0,
    chapterTitle: "第一章",
    logicalPage: 12,
    route: "#/read/book-1",
    segmentIndex: 2,
    segmentCount: 8,
    textAnchor: "真正的需求",
  },
  voiceLabel: "Vivi 2.0",
  speed: 1,
  stopRule: { type: "continuous" },
};

test("playback control is delivered only for the active session from parent", () => {
  const env = runtime();
  const actions = [];
  const bridge = new ReaderCenterPlaybackBridge({
    runtimeWindow: env.window,
    createId: () => "playback-1",
    now: () => 100,
  });
  bridge.setControlHandler((action) => actions.push(action));
  bridge.publish("playing", metadata);

  env.emit({ type: "reader-center:tts-control", sessionId: "other", action: "pause" });
  env.emit({ type: "reader-center:tts-control", sessionId: "playback-1", action: "pause" }, {});
  env.emit({ type: "reader-center:tts-control", sessionId: "playback-1", action: "bogus" });
  env.emit({ type: "reader-center:tts-control", sessionId: "playback-1", action: "focus-playback" });

  assert.deepEqual(actions, ["focus-playback"]);
});

test("dispose removes the playback control listener", () => {
  const env = runtime();
  const bridge = new ReaderCenterPlaybackBridge({ runtimeWindow: env.window });
  bridge.setControlHandler(() => {});
  assert.equal(env.listenerCount(), 1);
  bridge.dispose();
  assert.equal(env.listenerCount(), 0);
});
