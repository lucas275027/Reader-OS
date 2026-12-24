import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  generateReaderFeedbackCss,
  generateReaderFeedbackRuntimeSource,
} from "./generate-reader-feedback-foundation.mjs";
import { generateReaderLayerCss } from "./generate-reader-layer-css.mjs";
import {
  generateReaderOverlayCss,
  generateReaderOverlayRuntimeSource,
} from "./generate-reader-overlay-foundation.mjs";
import {
  generateReaderPrimitiveCss,
  generateReaderPrimitiveRuntimeSource,
} from "./generate-reader-primitives-foundation.mjs";

export const READER_V4_FOUNDATION_MARKER = "Reader OS V4.1 Layer System";
export const READER_V4_OVERLAY_MARKER = "Reader OS V4.1 Portal / Overlay Foundation";
export const READER_V4_PRIMITIVE_MARKER = "Reader OS V4.1 Primitive Foundation";
export const READER_V4_FEEDBACK_MARKER = "Reader OS V4.1 Feedback Foundation";
export const READER_V4_FOUNDATION_OWNER = "src/pages/manager/readerUiFoundationV4.css";
export const READER_V4_OVERLAY_RUNTIME_OWNER = "src/pages/manager/readerOverlayFoundationV4.ts";
export const READER_V4_PRIMITIVE_RUNTIME_OWNER = "src/pages/manager/readerPrimitiveFoundationV4.tsx";
export const READER_V4_FEEDBACK_RUNTIME_OWNER = "src/pages/manager/readerFeedbackFoundationV4.tsx";

const foundationOwners = [
  READER_V4_FOUNDATION_OWNER,
  READER_V4_OVERLAY_RUNTIME_OWNER,
  READER_V4_PRIMITIVE_RUNTIME_OWNER,
  READER_V4_FEEDBACK_RUNTIME_OWNER,
  "src/assets/lib/kookit.min.js",
];

export function snapshotReaderV4FoundationOwners(koodoRoot) {
  const foundationTarget = join(koodoRoot, READER_V4_FOUNDATION_OWNER);
  if (!existsSync(foundationTarget)) {
    throw new Error(`Reader V4 foundation owner is missing: ${READER_V4_FOUNDATION_OWNER}`);
  }
  const snapshot = new Map();
  for (const relative of foundationOwners) {
    const target = join(koodoRoot, relative);
    snapshot.set(relative, {
      existed: existsSync(target),
      content: existsSync(target) ? readFileSync(target, "utf8") : null,
    });
  }
  return snapshot;
}

export function restoreReaderV4FoundationOwners(koodoRoot, snapshot) {
  for (const [relative, state] of snapshot.entries()) {
    const target = join(koodoRoot, relative);
    if (state.existed) {
      writeFileSync(target, state.content, "utf8");
    } else {
      rmSync(target, { force: true });
    }
  }
}

export function applyReaderV4FoundationAssets(koodoRoot) {
  const foundationTarget = join(koodoRoot, READER_V4_FOUNDATION_OWNER);
  if (!existsSync(foundationTarget)) {
    throw new Error(`Reader V4 foundation owner is missing: ${READER_V4_FOUNDATION_OWNER}`);
  }

  const changed = [];
  let foundation = readFileSync(foundationTarget, "utf8").trimEnd();
  let foundationChanged = false;

  if (!foundation.includes(READER_V4_FOUNDATION_MARKER)) {
    foundation += `\n/* ${READER_V4_FOUNDATION_MARKER} */\n${generateReaderLayerCss().trimEnd()}`;
    foundationChanged = true;
  }
  if (!foundation.includes(READER_V4_OVERLAY_MARKER)) {
    foundation += `\n\n/* ${READER_V4_OVERLAY_MARKER} */\n${generateReaderOverlayCss().trimEnd()}`;
    foundationChanged = true;
  }
  if (!foundation.includes(READER_V4_PRIMITIVE_MARKER)) {
    foundation += `\n\n/* ${READER_V4_PRIMITIVE_MARKER} */\n${generateReaderPrimitiveCss().trimEnd()}`;
    foundationChanged = true;
  }
  if (!foundation.includes(READER_V4_FEEDBACK_MARKER)) {
    foundation += `\n\n/* ${READER_V4_FEEDBACK_MARKER} */\n${generateReaderFeedbackCss().trimEnd()}`;
    foundationChanged = true;
  }
  if (foundationChanged) {
    writeFileSync(foundationTarget, `${foundation}\n`, "utf8");
    changed.push(READER_V4_FOUNDATION_OWNER);
  }

  const runtimes = [
    [READER_V4_OVERLAY_RUNTIME_OWNER, generateReaderOverlayRuntimeSource({ typescript: true })],
    [READER_V4_PRIMITIVE_RUNTIME_OWNER, generateReaderPrimitiveRuntimeSource()],
    [READER_V4_FEEDBACK_RUNTIME_OWNER, generateReaderFeedbackRuntimeSource()],
  ];
  for (const [relative, source] of runtimes) {
    const target = join(koodoRoot, relative);
    const current = existsSync(target) ? readFileSync(target, "utf8") : null;
    if (current !== source) {
      writeFileSync(target, source, "utf8");
      changed.push(relative);
    }
  }

  return changed;
}
