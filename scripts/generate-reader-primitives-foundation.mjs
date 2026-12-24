import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { getReaderLayerContract } from "./generate-reader-layer-css.mjs";
import { getReaderOverlayContract } from "./generate-reader-overlay-foundation.mjs";

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const contractPath = resolve(scriptRoot, "..", "ui-foundation", "primitives.json");

function readPrimitiveDocument() {
  const document = JSON.parse(readFileSync(contractPath, "utf8"));
  if (document.schema !== "reader-os.primitive-foundation.v4.1") {
    throw new Error(`Unsupported Reader primitive schema: ${String(document.schema)}`);
  }
  return document;
}

function assertPositiveInteger(name, value) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Reader primitive ${name} must be a positive integer.`);
  }
}

export function getReaderPrimitiveContract() {
  const document = readPrimitiveDocument();
  const layerContract = getReaderLayerContract();
  const overlayContract = getReaderOverlayContract();
  const variants = document.button?.variants;
  const sizes = document.button?.sizes;
  if (!Array.isArray(variants) || variants.join(",") !== "neutral,primary,danger") {
    throw new Error("Reader button variants must be neutral, primary, danger.");
  }
  if (!Array.isArray(sizes) || sizes.join(",") !== "sm,md") {
    throw new Error("Reader button sizes must be sm, md.");
  }
  for (const size of sizes) {
    assertPositiveInteger(`button.heights.${size}`, document.button?.heights?.[size]);
    assertPositiveInteger(`iconButton.heights.${size}`, document.iconButton?.heights?.[size]);
  }
  assertPositiveInteger("button.radius", document.button?.radius);
  assertPositiveInteger("iconButton.radius", document.iconButton?.radius);
  assertPositiveInteger("menu.minWidth", document.menu?.minWidth);
  assertPositiveInteger("menu.maxWidth", document.menu?.maxWidth);
  assertPositiveInteger("menu.itemHeight", document.menu?.itemHeight);
  assertPositiveInteger("menu.radius", document.menu?.radius);
  assertPositiveInteger("popover.radius", document.popover?.radius);
  if (document.iconButton?.labelRequired !== true) {
    throw new Error("Reader icon button must require an accessible label.");
  }
  if (document.menu?.role !== "menu" || document.menu?.itemRole !== "menuitem") {
    throw new Error("Reader menu roles must be menu/menuitem.");
  }
  for (const layer of [document.menu?.layer, document.popover?.layer]) {
    if (!(layer in layerContract) || !overlayContract.layers.includes(layer)) {
      throw new Error(`Reader primitive layer ${String(layer)} is not a formal overlay layer.`);
    }
  }
  return {
    button: {
      variants: [...variants],
      sizes: [...sizes],
      heights: { ...document.button.heights },
      radius: document.button.radius,
    },
    iconButton: {
      labelRequired: true,
      sizes: [...document.iconButton.sizes],
      heights: { ...document.iconButton.heights },
      radius: document.iconButton.radius,
    },
    menu: { ...document.menu },
    popover: { ...document.popover },
  };
}

export function generateReaderPrimitiveCss() {
  const contract = getReaderPrimitiveContract();
  const scope = ":where(.reader-os-app, #reader-os-overlay-root)";
  return `${scope} {\n  --ros-control-height-sm: ${contract.button.heights.sm}px;\n  --ros-control-height-md: ${contract.button.heights.md}px;\n  --ros-control-radius: ${contract.button.radius}px;\n  --ros-menu-radius: ${contract.menu.radius}px;\n  --ros-popover-radius: ${contract.popover.radius}px;\n}\n\n${scope} .ros-button,\n${scope} .ros-icon-button {\n  box-sizing: border-box;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  border: 1px solid var(--ros-border-soft, var(--background-modifier-border));\n  border-radius: var(--ros-control-radius);\n  background: var(--ros-surface-1, var(--background-primary));\n  color: var(--text-normal);\n  font: inherit;\n  line-height: 1;\n  cursor: pointer;\n  user-select: none;\n}\n\n${scope} .ros-button {\n  min-width: 0;\n  padding-inline: 10px;\n}\n\n${scope} .ros-icon-button {\n  width: var(--ros-control-height-md);\n  padding: 0;\n}\n\n${scope} .ros-button--sm,\n${scope} .ros-icon-button--sm {\n  min-height: var(--ros-control-height-sm);\n}\n\n${scope} .ros-button--md,\n${scope} .ros-icon-button--md {\n  min-height: var(--ros-control-height-md);\n}\n\n${scope} .ros-icon-button--sm { width: var(--ros-control-height-sm); }\n${scope} .ros-icon-button--md { width: var(--ros-control-height-md); }\n\n${scope} .ros-button:hover:not([disabled]),\n${scope} .ros-icon-button:hover:not([disabled]),\n${scope} .ros-menu-item:hover:not([aria-disabled="true"]) {\n  background: var(--background-modifier-hover);\n}\n\n${scope} .ros-button:focus-visible,\n${scope} .ros-icon-button:focus-visible,\n${scope} .ros-menu-item:focus-visible {\n  outline: 2px solid var(--interactive-accent);\n  outline-offset: 2px;\n}\n\n${scope} .ros-button[disabled],\n${scope} .ros-icon-button[disabled],\n${scope} .ros-menu-item[aria-disabled="true"] {\n  opacity: 0.45;\n  cursor: not-allowed;\n}\n\n${scope} .ros-button--primary {\n  border-color: var(--interactive-accent);\n  background: var(--interactive-accent);\n  color: var(--text-on-accent, white);\n}\n\n${scope} .ros-button--danger {\n  border-color: var(--text-error, #e05252);\n  color: var(--text-error, #e05252);\n}\n\n${scope} .ros-popover,\n${scope} .ros-menu {\n  border: 1px solid var(--ros-border-soft, var(--background-modifier-border));\n  background: var(--ros-surface-1, var(--background-primary));\n  color: var(--text-normal);\n  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);\n}\n\n${scope} .ros-popover {\n  border-radius: var(--ros-popover-radius);\n}\n\n${scope} .ros-menu {\n  min-width: ${contract.menu.minWidth}px;\n  max-width: min(${contract.menu.maxWidth}px, calc(100vw - 24px));\n  padding: 6px;\n  border-radius: var(--ros-menu-radius);\n}\n\n${scope} .ros-menu-item {\n  width: 100%;\n  min-height: ${contract.menu.itemHeight}px;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 0 9px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: start;\n  cursor: pointer;\n}\n`;
}

export function generateReaderPrimitiveRuntimeSource() {
  const contract = getReaderPrimitiveContract();
  return `import React, { useEffect, useRef } from "react";\nimport ReactDOM from "react-dom";\nimport {\n  READER_OVERLAY_SOURCE_SELECTOR,\n  bindReaderOverlayDismiss,\n  ensureReaderOverlayRoot,\n  focusReaderOverlaySurface,\n  syncReaderOverlayTheme,\n} from "./readerOverlayFoundationV4";\n\ntype ReaderButtonVariant = "neutral" | "primary" | "danger";\ntype ReaderControlSize = "sm" | "md";\ntype ReaderOverlayLayer = "dropdown" | "popover" | "selection" | "modal" | "toast";\n\nfunction classes(...values: Array<string | false | null | undefined>) {\n  return values.filter(Boolean).join(" ");\n}\n\nfunction handleReaderMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {\n  const items = Array.from(\n    event.currentTarget.querySelectorAll<HTMLElement>(\n      '[role="menuitem"]:not([aria-disabled="true"])',\n    ),\n  );\n  if (items.length === 0) return;\n  const active = document.activeElement as HTMLElement | null;\n  const currentIndex = active ? items.indexOf(active) : -1;\n  let nextIndex = currentIndex;\n  if (event.key === "ArrowDown") {\n    nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;\n  } else if (event.key === "ArrowUp") {\n    nextIndex = currentIndex < 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length;\n  } else if (event.key === "Home") {\n    nextIndex = 0;\n  } else if (event.key === "End") {\n    nextIndex = items.length - 1;\n  } else {\n    return;\n  }\n  event.preventDefault();\n  items[nextIndex]?.focus();\n}\n\nexport type ReaderButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {\n  variant?: ReaderButtonVariant;\n  size?: ReaderControlSize;\n};\n\nexport function ReaderButton({ variant = "neutral", size = "md", className, type = "button", ...props }: ReaderButtonProps) {\n  return (\n    <button\n      type={type}\n      className={classes("ros-button", "ros-button--" + variant, "ros-button--" + size, className)}\n      {...props}\n    />\n  );\n}\n\nexport type ReaderIconButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & {\n  "aria-label": string;\n  size?: ReaderControlSize;\n};\n\nexport function ReaderIconButton({ size = "md", className, type = "button", ...props }: ReaderIconButtonProps) {\n  return (\n    <button\n      type={type}\n      className={classes("ros-icon-button", "ros-icon-button--" + size, className)}\n      {...props}\n    />\n  );\n}\n\nexport type ReaderPopoverProps = {\n  open: boolean;\n  onDismiss: (reason: string) => void;\n  triggerRef?: React.RefObject<HTMLElement>;\n  layer?: ReaderOverlayLayer;\n  role?: React.AriaRole;\n  className?: string;\n  style?: React.CSSProperties;\n  autoFocus?: boolean;\n  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;\n  children: React.ReactNode;\n};\n\nexport function ReaderPopover({\n  open,\n  onDismiss,\n  triggerRef,\n  layer = ${JSON.stringify(contract.popover.layer)},\n  role,\n  className,\n  style,\n  autoFocus = false,\n  onKeyDown,\n  children,\n}: ReaderPopoverProps) {\n  const surfaceRef = useRef<HTMLDivElement>(null);\n  const overlayRoot =\n    open && typeof document !== "undefined"\n      ? ensureReaderOverlayRoot(document, document.querySelector(READER_OVERLAY_SOURCE_SELECTOR))\n      : null;\n\n  useEffect(() => {\n    if (!open || !overlayRoot || !surfaceRef.current) return;\n    const source = document.querySelector(READER_OVERLAY_SOURCE_SELECTOR);\n    if (source) syncReaderOverlayTheme(overlayRoot, source);\n    const cleanup = bindReaderOverlayDismiss({\n      document,\n      root: overlayRoot,\n      surface: surfaceRef.current,\n      layer,\n      onDismiss,\n      restoreFocusTo: triggerRef?.current ?? null,\n    });\n    if (autoFocus) focusReaderOverlaySurface(surfaceRef.current);\n    return cleanup;\n  }, [open, overlayRoot, layer, onDismiss, triggerRef, autoFocus]);\n\n  if (!open || !overlayRoot) return null;\n  return ReactDOM.createPortal(\n    <div\n      ref={surfaceRef}\n      role={role}\n      className={classes("ros-popover", className)}\n      style={style}\n      onKeyDown={onKeyDown}\n      data-ros-overlay-surface="true"\n      data-ros-overlay-layer={layer}\n    >\n      {children}\n    </div>,\n    overlayRoot,\n  );\n}\n\nexport type ReaderMenuProps = Omit<ReaderPopoverProps, "layer" | "role" | "className"> & {\n  className?: string;\n};\n\nexport function ReaderMenu({ className, onKeyDown, ...props }: ReaderMenuProps) {\n  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (event) => {\n    handleReaderMenuKeyDown(event);\n    onKeyDown?.(event);\n  };\n  return (\n    <ReaderPopover\n      {...props}\n      layer=${JSON.stringify(contract.menu.layer)}\n      role="menu"\n      className={classes("ros-menu", className)}\n      autoFocus={props.autoFocus ?? true}\n      onKeyDown={handleKeyDown}\n    />\n  );\n}\n\nexport type ReaderMenuItemProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "role"> & {\n  disabled?: boolean;\n};\n\nexport function ReaderMenuItem({ disabled = false, className, type = "button", ...props }: ReaderMenuItemProps) {\n  return (\n    <button\n      type={type}\n      role="menuitem"\n      aria-disabled={disabled ? "true" : undefined}\n      disabled={disabled}\n      className={classes("ros-menu-item", className)}\n      {...props}\n    />\n  );\n}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(generateReaderPrimitiveCss());
}
