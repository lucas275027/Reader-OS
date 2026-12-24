import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { getReaderLayerContract } from "./generate-reader-layer-css.mjs";

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const contractPath = resolve(scriptRoot, "..", "ui-foundation", "overlay.json");

function readOverlayDocument() {
  const document = JSON.parse(readFileSync(contractPath, "utf8"));
  if (document.schema !== "reader-os.overlay-foundation.v4.1") {
    throw new Error(`Unsupported Reader overlay schema: ${String(document.schema)}`);
  }
  return document;
}

export function getReaderOverlayContract() {
  const document = readOverlayDocument();
  const layerContract = getReaderLayerContract();
  const requiredStrings = [
    ["rootId", document.rootId],
    ["sourceSelector", document.sourceSelector],
    ["rootAttribute", document.rootAttribute],
    ["surfaceAttribute", document.surfaceAttribute],
    ["layerAttribute", document.layerAttribute],
  ];
  for (const [name, value] of requiredStrings) {
    if (typeof value !== "string" || value.trim() === "") {
      throw new Error(`Reader overlay ${name} must be a non-empty string.`);
    }
  }
  if (!Array.isArray(document.themeClasses) || document.themeClasses.length !== 2) {
    throw new Error("Reader overlay themeClasses must define dark and light host classes.");
  }
  if (!Array.isArray(document.themeVariables) || document.themeVariables.length === 0) {
    throw new Error("Reader overlay themeVariables must not be empty.");
  }
  if (!Array.isArray(document.layers) || document.layers.length === 0) {
    throw new Error("Reader overlay layers must not be empty.");
  }
  for (const layer of document.layers) {
    if (!(layer in layerContract)) {
      throw new Error(`Reader overlay layer ${String(layer)} is not present in the formal layer system.`);
    }
  }
  if (
    document.dismiss?.outsidePointer !== true ||
    document.dismiss?.restoreFocus !== true ||
    typeof document.dismiss?.escapeKey !== "string"
  ) {
    throw new Error("Reader overlay dismiss contract is incomplete.");
  }
  return {
    rootId: document.rootId,
    sourceSelector: document.sourceSelector,
    rootAttribute: document.rootAttribute,
    surfaceAttribute: document.surfaceAttribute,
    layerAttribute: document.layerAttribute,
    themeClasses: [...document.themeClasses],
    themeVariables: [...document.themeVariables],
    layers: [...document.layers],
    dismiss: { ...document.dismiss },
  };
}

export function generateReaderOverlayCss() {
  const contract = getReaderOverlayContract();
  const rootSelector = `#${contract.rootId}[${contract.rootAttribute}="true"]`;
  const layerRules = contract.layers
    .map(
      (layer) =>
        `${rootSelector} [${contract.layerAttribute}="${layer}"] {\n  z-index: var(--ros-layer-${layer});\n}`,
    )
    .join("\n\n");
  return `${rootSelector} {\n  position: absolute;\n  inset: 0;\n  overflow: visible;\n  pointer-events: none;\n}\n\n${rootSelector} [${contract.surfaceAttribute}="true"] {\n  pointer-events: auto;\n}\n\n${layerRules}\n`;
}

export function generateReaderOverlayRuntimeSource({ typescript = false } = {}) {
  const contract = getReaderOverlayContract();
  const focusableSelector = [
    "button:not([disabled])",
    "[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex=\"-1\"])",
  ].join(", ");

  return [
    `export const READER_OVERLAY_ROOT_ID = ${JSON.stringify(contract.rootId)};`,
    `export const READER_OVERLAY_SOURCE_SELECTOR = ${JSON.stringify(contract.sourceSelector)};`,
    `const ROOT_ATTRIBUTE = ${JSON.stringify(contract.rootAttribute)};`,
    `const SURFACE_ATTRIBUTE = ${JSON.stringify(contract.surfaceAttribute)};`,
    `const LAYER_ATTRIBUTE = ${JSON.stringify(contract.layerAttribute)};`,
    `const THEME_CLASSES = ${JSON.stringify(contract.themeClasses)};`,
    `const THEME_VARIABLES = ${JSON.stringify(contract.themeVariables)};`,
    `const ESCAPE_KEY = ${JSON.stringify(contract.dismiss.escapeKey)};`,
    `const FOCUSABLE_SELECTOR = ${JSON.stringify(focusableSelector)};`,
    "const overlayStacks = new WeakMap();",
    "",
    "export function syncReaderOverlayTheme(root, source, getComputedStyleFn = globalThis.getComputedStyle) {",
    "  if (!root || !source) return root;",
    "  for (const className of THEME_CLASSES) root.classList.toggle(className, source.classList.contains(className));",
    "  if (source.dataset?.readerUiTheme) root.setAttribute('data-reader-ui-theme', source.dataset.readerUiTheme);",
    "  const style = typeof getComputedStyleFn === 'function' ? getComputedStyleFn(source) : null;",
    "  for (const property of THEME_VARIABLES) {",
    "    const value = style?.getPropertyValue?.(property)?.trim?.() ?? '';",
    "    if (value) root.style.setProperty(property, value);",
    "    else root.style.removeProperty(property);",
    "  }",
    "  return root;",
    "}",
    "",
    `export function ensureReaderOverlayRoot(documentObject = globalThis.document, source${typescript ? ": Element | null" : ""} = null, getComputedStyleFn = globalThis.getComputedStyle) {`,
    "  if (!documentObject?.body) throw new Error('Reader overlay root requires a document body.');",
    "  let root = documentObject.getElementById(READER_OVERLAY_ROOT_ID);",
    "  if (!root) {",
    "    root = documentObject.createElement('div');",
    "    root.id = READER_OVERLAY_ROOT_ID;",
    "    root.setAttribute(ROOT_ATTRIBUTE, 'true');",
    "    documentObject.body.appendChild(root);",
    "  }",
    "  const themeSource = source ?? documentObject.querySelector(READER_OVERLAY_SOURCE_SELECTOR);",
    "  if (themeSource) syncReaderOverlayTheme(root, themeSource, getComputedStyleFn);",
    "  return root;",
    "}",
    "",
    "export function registerReaderOverlaySurface(root, surface) {",
    "  if (!root || !surface) throw new Error('Reader overlay registration requires root and surface.');",
    "  const stack = overlayStacks.get(root) ?? [];",
    "  stack.push(surface);",
    "  overlayStacks.set(root, stack);",
    "  let registered = true;",
    "  const unregister = () => {",
    "    if (!registered) return;",
    "    registered = false;",
    "    const current = overlayStacks.get(root) ?? [];",
    "    const index = current.lastIndexOf(surface);",
    "    if (index >= 0) current.splice(index, 1);",
    "    if (current.length === 0) overlayStacks.delete(root);",
    "  };",
    "  return {",
    "    isTopMost: () => {",
    "      const current = overlayStacks.get(root) ?? [];",
    "      return current[current.length - 1] === surface;",
    "    },",
    "    unregister,",
    "  };",
    "}",
    "",
    "export function restoreReaderOverlayFocus(trigger) {",
    "  if (!trigger || trigger.isConnected === false || typeof trigger.focus !== 'function') return false;",
    "  trigger.focus({ preventScroll: true });",
    "  return true;",
    "}",
    "",
    "export function focusReaderOverlaySurface(surface) {",
    "  if (!surface) return null;",
    "  const target = surface.querySelector?.(FOCUSABLE_SELECTOR) ?? surface;",
    "  if (target === surface && !surface.hasAttribute?.('tabindex')) surface.setAttribute?.('tabindex', '-1');",
    "  target.focus?.({ preventScroll: true });",
    "  return target;",
    "}",
    "",
    `export function bindReaderOverlayDismiss({ document: documentObject = globalThis.document, root, surface, layer = null, onDismiss, restoreFocusTo = null }${typescript ? ": { document?: Document; root: HTMLElement; surface: HTMLElement; layer?: string | null; onDismiss?: (reason: string) => void; restoreFocusTo?: HTMLElement | null }" : ""}) {`,
    "  if (!documentObject || !root || !surface) throw new Error('Reader overlay dismiss binding requires document, root and surface.');",
    "  surface.setAttribute?.(SURFACE_ATTRIBUTE, 'true');",
    "  if (layer) surface.setAttribute?.(LAYER_ATTRIBUTE, layer);",
    "  const registration = registerReaderOverlaySurface(root, surface);",
    "  let dismissed = false;",
    "  const dismiss = (reason) => {",
    "    if (dismissed) return;",
    "    dismissed = true;",
    "    registration.unregister();",
    "    onDismiss?.(reason);",
    "    restoreReaderOverlayFocus(restoreFocusTo);",
    "  };",
    "  const onPointerDown = (event) => {",
    "    if (!registration.isTopMost()) return;",
    "    if (!surface.contains(event.target)) dismiss('outside-pointer');",
    "  };",
    "  const onKeyDown = (event) => {",
    "    if (!registration.isTopMost() || event.key !== ESCAPE_KEY) return;",
    "    event.preventDefault?.();",
    "    dismiss('escape');",
    "  };",
    "  documentObject.addEventListener('pointerdown', onPointerDown, true);",
    "  documentObject.addEventListener('keydown', onKeyDown, true);",
    "  return () => {",
    "    documentObject.removeEventListener('pointerdown', onPointerDown, true);",
    "    documentObject.removeEventListener('keydown', onKeyDown, true);",
    "    registration.unregister();",
    "  };",
    "}",
    "",
  ].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(generateReaderOverlayCss());
}
