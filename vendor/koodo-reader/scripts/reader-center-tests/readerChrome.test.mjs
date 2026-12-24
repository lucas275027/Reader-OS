import test from "node:test";
import assert from "node:assert/strict";
import {
  CLOSED_READER_CHROME_STATE,
  getReaderChromeStateAfterSurfaceClick,
  getReaderChromeStateForMenuItem,
} from "../../src/pages/reader/readerChrome.js";

test("immersive mode starts with quick menu and panels closed", () => {
  assert.deepEqual(CLOSED_READER_CHROME_STATE, {
    isReadingMenuOpen: false,
    activeReadingMenuItem: null,
    isOpenLeftPanel: false,
    isOpenRightPanel: false,
    isOpenTopPanel: false,
    isOpenBottomPanel: false,
  });
});

test("surface click opens the quick menu from immersive mode", () => {
  assert.deepEqual(
    getReaderChromeStateAfterSurfaceClick(CLOSED_READER_CHROME_STATE),
    {
      ...CLOSED_READER_CHROME_STATE,
      isReadingMenuOpen: true,
      activeReadingMenuItem: null,
    },
  );
});

test("surface click closes quick menu and open panel", () => {
  assert.deepEqual(
    getReaderChromeStateAfterSurfaceClick({
      ...CLOSED_READER_CHROME_STATE,
      isReadingMenuOpen: true,
      isOpenBottomPanel: true,
    }),
    CLOSED_READER_CHROME_STATE,
  );
});

test("appearance opens only the right settings panel", () => {
  assert.deepEqual(getReaderChromeStateForMenuItem("appearance"), {
    ...CLOSED_READER_CHROME_STATE,
    isReadingMenuOpen: true,
    activeReadingMenuItem: "appearance",
    isOpenRightPanel: true,
  });
});

test("contents and notes use the navigation drawer", () => {
  for (const item of ["contents", "notes"]) {
    assert.deepEqual(getReaderChromeStateForMenuItem(item), {
      ...CLOSED_READER_CHROME_STATE,
      isReadingMenuOpen: true,
      activeReadingMenuItem: item,
      isOpenLeftPanel: true,
    });
  }
});
