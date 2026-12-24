import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../src/pages/reader/index.css", import.meta.url), "utf8");
const reader = readFileSync(new URL("../../src/pages/reader/component.tsx", import.meta.url), "utf8");
const viewer = readFileSync(new URL("../../src/containers/viewer/component.tsx", import.meta.url), "utf8");
const mouseEvent = readFileSync(new URL("../../src/utils/reader/mouseEvent.ts", import.meta.url), "utf8");
const navigationPanel = readFileSync(new URL("../../src/containers/panels/navigationPanel/component.tsx", import.meta.url), "utf8");
const viewerInterface = readFileSync(new URL("../../src/containers/viewer/interface.tsx", import.meta.url), "utf8");

test("Reader wires the immersive quick-menu controller", () => {
  assert.match(reader, /getReaderChromeStateAfterSurfaceClick/);
  assert.match(reader, /handleReadingSurfaceClick/);
  assert.match(reader, /handleReadingMenuItem/);
  assert.match(reader, /selectNavTab/);
  assert.match(reader, /reader-center-quick-menu/);
  assert.match(reader, /activeReadingMenuItem/);
  assert.match(reader, /handleReadingSurfaceClick:\s*this\.handleReadingSurfaceClick/);
  assert.match(reader, /handleReaderKeyDown:\s*this\.handleReaderKeyDown/);
});

test("Viewer forwards a clean content click to the Reader chrome controller", () => {
  assert.match(viewerInterface, /handleReadingSurfaceClick:\s*\(\) => void/);
  assert.match(viewerInterface, /handleReaderKeyDown:\s*\(event: KeyboardEvent\) => void/);
  assert.match(viewer, /this\.props\.handleReadingSurfaceClick\(\)/);
  assert.match(viewer, /doc\.addEventListener\(\"keydown\", this\.props\.handleReaderKeyDown\)/);
  assert.match(viewer, /getSelection\(\)\?\.toString\(\)\.trim\(\)/);
  assert.match(viewer, /closest\(\"a, button, input, textarea, select\"\)/);
});


test("quick-menu navigation selects tabs without legacy toggle semantics", () => {
  assert.match(mouseEvent, /NAV_TAB_SELECT_EVENT/);
  assert.match(mouseEvent, /selectNavTab/);
  assert.match(navigationPanel, /NAV_TAB_SELECT_EVENT/);
  assert.match(navigationPanel, /handleNavTabSelect/);
});


test("reader chrome CSS hides legacy edge triggers and overlays the bottom menu", () => {
  assert.match(css, /\.reader-center-quick-menu/);
  assert.match(css, /\.left-panel[\s\S]*display:\s*none/);
  assert.match(css, /position:\s*absolute/);
});


test("quick-menu panels stay open when the pointer leaves them", () => {
  assert.match(reader, /if \(!this\.state\.isReadingMenuOpen\) \{\s*this\.scheduleLeaveReader\(\"right\"\)/);
  assert.match(reader, /if \(!this\.state\.isReadingMenuOpen\) \{\s*this\.scheduleLeaveReader\(\"left\"\)/);
  assert.match(reader, /if \(!this\.state\.isReadingMenuOpen\) \{\s*this\.scheduleLeaveReader\(\"bottom\"\)/);
});


test("side drawers add a dismissible reading scrim", () => {
  assert.match(reader, /reader-center-panel-scrim/);
  assert.match(reader, /onClick=\{this\.handleReadingSurfaceClick\}/);
  assert.match(css, /\.reader-center-panel-scrim/);
});
