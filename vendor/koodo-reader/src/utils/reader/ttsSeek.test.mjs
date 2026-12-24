import test from "node:test";
import assert from "node:assert/strict";
import {
  clearTtsHighlight,
  findSpeechIndexForClickedText,
  shouldHandleTtsSeekClick,
} from "./ttsSeek.ts";

test("stop clears the active TTS highlight through rendition", () => {
  const calls = [];
  clearTtsHighlight({
    highlightAudioNode(text, style) {
      calls.push([text, style]);
    },
  });
  assert.deepEqual(calls, [["", ""]]);
});

test("click inside a paragraph maps to the nearest audiobook semantic chunk", () => {
  const block =
    "然而，持续性的理性思考并不容易实践。虽然人们都在试图改变焦虑状态，可有的人只停留在抱怨。少数的人开始行动。";
  const nodes = [
    "然而，持续性的理性思考并不容易实践。",
    "虽然人们都在试图改变焦虑状态，可有的人只停留在抱怨。",
    "少数的人开始行动。",
  ];
  const prefix = "然而，持续性的理性思考并不容易实践。虽然人们都在试图改变焦虑状态";

  assert.equal(findSpeechIndexForClickedText(block, prefix, nodes, 0), 1);
});

test("click mapping prefers the matching occurrence nearest the current index", () => {
  const block = "结论先行。结论先行。然后展开论据。";
  const nodes = ["结论先行。", "结论先行。", "然后展开论据。"];
  const prefix = "结论先行。结论";

  assert.equal(findSpeechIndexForClickedText(block, prefix, nodes, 1), 1);
});

test("seek click only handles plain primary-button reading clicks", () => {
  assert.equal(
    shouldHandleTtsSeekClick({
      isAudioOn: true,
      button: 0,
      hasSelection: false,
      isInteractiveTarget: false,
    }),
    true
  );
  assert.equal(
    shouldHandleTtsSeekClick({
      isAudioOn: true,
      button: 0,
      hasSelection: true,
      isInteractiveTarget: false,
    }),
    false
  );
  assert.equal(
    shouldHandleTtsSeekClick({
      isAudioOn: true,
      button: 0,
      hasSelection: false,
      isInteractiveTarget: true,
    }),
    false
  );
  assert.equal(
    shouldHandleTtsSeekClick({
      isAudioOn: false,
      button: 0,
      hasSelection: false,
      isInteractiveTarget: false,
    }),
    false
  );
});
