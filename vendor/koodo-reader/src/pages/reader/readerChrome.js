/** @typedef {"left" | "right" | "top" | "bottom"} ReaderPanelPosition */
/** @typedef {"contents" | "ai" | "notes" | "speech" | "appearance" | "more"} ReadingMenuItem */

export const CLOSED_READER_CHROME_STATE = {
  isReadingMenuOpen: false,
  activeReadingMenuItem: null,
  isOpenLeftPanel: false,
  isOpenRightPanel: false,
  isOpenTopPanel: false,
  isOpenBottomPanel: false,
};

/** @type {Record<ReadingMenuItem, ReaderPanelPosition>} */
const PANEL_BY_MENU_ITEM = {
  contents: "left",
  ai: "right",
  notes: "left",
  speech: "right",
  appearance: "right",
  more: "top",
};

const MENU_ITEM_BY_PANEL_POSITION = {
  left: "contents",
  right: "appearance",
  top: "more",
  bottom: null,
};

/**
 * @param {ReaderPanelPosition} position
 * @returns {ReadingMenuItem | null}
 */
export const getReaderMenuItemForPanelPosition = (position) =>
  MENU_ITEM_BY_PANEL_POSITION[position] || null;

/**
 * Legacy panel-position events are still emitted by existing panels. Match
 * them against the semantic item instead of collapsing left/right to one
 * canonical item, so Notes/Speech can close themselves without reopening a
 * sibling panel.
 * @param {ReadingMenuItem | null | undefined} item
 * @param {ReaderPanelPosition} position
 */
export const doesReaderMenuItemUsePanelPosition = (item, position) =>
  Boolean(item && PANEL_BY_MENU_ITEM[item] === position);


const BLOCKING_POPUP_MODES = new Set(["note", "dict", "trans", "assistant"]);

/**
 * Selection/editor popups own the interaction layer while open. Reader chrome
 * must disappear rather than competing by z-index.
 * @param {boolean} isOpenMenu
 * @param {string} menuMode
 */
export const isBlockingReaderPopupOpen = (isOpenMenu, menuMode) =>
  Boolean(isOpenMenu && BLOCKING_POPUP_MODES.has(menuMode));

/** @param {ReadingMenuItem} item */
export const getReaderChromeStateForMenuItem = (item) => {
  const position = PANEL_BY_MENU_ITEM[item];
  const stateKey = `isOpen${position[0].toUpperCase()}${position.slice(1)}Panel`;
  return {
    ...CLOSED_READER_CHROME_STATE,
    isReadingMenuOpen: true,
    activeReadingMenuItem: item,
    [stateKey]: true,
  };
};

/**
 * @param {{
 *   isReadingMenuOpen: boolean,
 *   activeReadingMenuItem?: ReadingMenuItem | null,
 *   isOpenLeftPanel: boolean,
 *   isOpenRightPanel: boolean,
 *   isOpenTopPanel: boolean,
 *   isOpenBottomPanel: boolean,
 * }} state
 */
export const getReaderChromeStateAfterSurfaceClick = (state) => {
  const hasOpenPanel =
    state.isOpenLeftPanel ||
    state.isOpenRightPanel ||
    state.isOpenTopPanel ||
    state.isOpenBottomPanel;
  if (state.isReadingMenuOpen || hasOpenPanel) {
    return {
      ...CLOSED_READER_CHROME_STATE,
      isReadingMenuOpen: true,
    };
  }
  return {
    ...CLOSED_READER_CHROME_STATE,
    isReadingMenuOpen: true,
    activeReadingMenuItem: null,
  };
};

/** @typedef {"floating" | "drawer" | "sheet"} ReaderContextPresentation */

/** @param {number} viewportWidth @returns {ReaderContextPresentation} */
export const getReaderContextPresentation = (viewportWidth) => {
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 0;
  if (width < 760) return "sheet";
  if (width < 1280) return "drawer";
  return "floating";
};

/**
 * Mirrors the desktop WeRead reading shell while keeping narrow Obsidian panes
 * usable. The returned values drive shared CSS variables for the page card,
 * floating toolbar and page controls.
 */
export const getReaderShellMetrics = (viewportWidth, viewportHeight) => {
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 0;
  const height = Number.isFinite(viewportHeight) ? viewportHeight : 0;
  if (width < 760) {
    return {
      inlineMargin: 56,
      topMargin: 44,
      bottomMargin: 12,
      toolbarRight: 6,
      pageInlineInset: 8,
      pageTopInset: 40,
      pageBottomInset: 56,
    };
  }
  const inlineMargin = Math.round(
    Math.min(190, Math.max(72, width * 0.099))
  );
  return {
    inlineMargin,
    topMargin: Math.round(Math.min(72, Math.max(52, height * 0.0784))),
    bottomMargin: Math.round(Math.min(56, Math.max(40, height * 0.061))),
    toolbarRight: Math.max(12, inlineMargin - 80),
    pageInlineInset: 80,
    pageTopInset: 56,
    pageBottomInset: 68,
  };
};

/**
 * Coalesces render requests made during the short post-render lock. A request
 * must never disappear just because the rendition is still settling.
 */
export const createReaderRenderGate = () => {
  let locked = false;
  let pending = false;
  return {
    deferIfLocked() {
      if (!locked) return false;
      pending = true;
      return true;
    },
    lock() {
      locked = true;
    },
    unlock() {
      locked = false;
      const shouldRender = pending;
      pending = false;
      return shouldRender;
    },
  };
};

const readerSurfaceClickHandlers = new WeakMap();
const readerSurfacePointerDownHandlers = new WeakMap();

/**
 * Renditions emit `rendered` after every page change. Rebinding without first
 * removing the prior listener makes one click toggle the chrome many times.
 * @param {Document} doc
 * @param {() => void} onSurfaceClick
 */
export const bindReaderSurfaceClick = (doc, onSurfaceClick) => {
  const previousHandler = readerSurfaceClickHandlers.get(doc);
  if (previousHandler) doc.removeEventListener("click", previousHandler);

  const handler = (event) => {
    const target = event.target;
    if (target?.closest?.("a, button, input, textarea, select")) return;
    const selectionText = doc.getSelection()?.toString().trim() || "";
    if (selectionText) return;
    onSurfaceClick();
  };
  readerSurfaceClickHandlers.set(doc, handler);
  doc.addEventListener("click", handler);
};

/**
 * Pointer-down runs before a new selection is created, so an existing
 * selection toolbar can be dismissed without immediately closing the toolbar
 * that the current drag will open on pointer-up.
 * @param {Document} doc
 * @param {() => void} onSurfacePointerDown
 */
export const bindReaderSurfacePointerDown = (doc, onSurfacePointerDown) => {
  const previousHandler = readerSurfacePointerDownHandlers.get(doc);
  if (previousHandler) doc.removeEventListener("pointerdown", previousHandler);

  const handler = (event) => {
    const target = event.target;
    if (target?.closest?.("a, button, input, textarea, select")) return;
    onSurfacePointerDown();
  };
  readerSurfacePointerDownHandlers.set(doc, handler);
  doc.addEventListener("pointerdown", handler);
};

const colorChannels = (value = "") => {
  const hex = value.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  if (hex) {
    const normalized =
      hex.length === 3
        ? hex
            .split("")
            .map((part) => part + part)
            .join("")
        : hex;
    return [0, 2, 4].map((offset) =>
      Number.parseInt(normalized.slice(offset, offset + 2), 16)
    );
  }
  const rgb = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
};

/** Keep utility panels neutral and readable even when page colors are custom. */
export const getReaderPanelTheme = (pageBackground = "") => {
  const channels = colorChannels(pageBackground);
  const luminance = channels
    ? (channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722) /
      255
    : 1;
  return luminance < 0.42
    ? {
        backgroundColor: "rgba(31, 32, 34, 0.98)",
        color: "#f2f2f0",
        colorScheme: "dark",
      }
    : {
        backgroundColor: "rgba(250, 250, 248, 0.98)",
        color: "#2f3133",
        colorScheme: "light",
      };
};

const SURFACE_PRESETS = new Map([
  ["255,255,255", { pageBackground: "#ffffff", stageBackground: "#f1f2f4" }],
  ["197,231,207", { pageBackground: "#edf4ee", stageBackground: "#e5ebe6" }],
  ["233,216,188", { pageBackground: "#f4eddf", stageBackground: "#ece8e1" }],
  ["44,47,49", { pageBackground: "#252728", stageBackground: "#1e2021" }],
]);

const toHexColor = (channels) =>
  `#${channels
    .map((channel) =>
      Math.max(0, Math.min(255, Math.round(channel)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;

const mixColor = (base, accent, accentWeight) =>
  toHexColor(
    base.map(
      (channel, index) =>
        channel * (1 - accentWeight) + accent[index] * accentWeight
    )
  );

/**
 * Translate raw swatches into restrained reading surfaces. Built-in themes
 * receive hand-tuned WeRead-like values; custom colors keep only a quiet tint.
 */
export const getReaderSurfaceTheme = (pageBackground = "") => {
  const channels = colorChannels(pageBackground) || [255, 255, 255];
  const preset = SURFACE_PRESETS.get(channels.map(Math.round).join(","));
  if (preset) return preset;

  const luminance =
    (channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722) /
    255;
  return luminance < 0.42
    ? {
        pageBackground: mixColor([37, 39, 40], channels, 0.18),
        stageBackground: mixColor([30, 32, 33], channels, 0.1),
      }
    : {
        pageBackground: mixColor([250, 250, 248], channels, 0.16),
        stageBackground: mixColor([241, 242, 244], channels, 0.06),
      };
};


/** Context chrome follows the resolved Reader surface, never the host theme. */
export const getReaderContextTheme = (pageBackground = "") => {
  const surface = getReaderSurfaceTheme(pageBackground);
  return { surface, panel: getReaderPanelTheme(surface.pageBackground) };
};
