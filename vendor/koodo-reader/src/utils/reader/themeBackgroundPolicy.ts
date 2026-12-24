const TARGET_SELECTOR = [
  "a",
  "article",
  "cite",
  "div",
  "li",
  "p",
  'span:not(.kookit-note):not(.kookit-note-icon):not(.kookit-highlight-text):not(.kookit-note-tooltip):not(.kookit-word-def):not(.kookit-word-tooltip):not(.kookit-text-rule-replace):not(.kookit-text-rule-delete):not([class*="hljs"])',
  "pre",
  "dt",
  "dd",
  "table",
  "bold",
  "font",
  "blockquote",
  "section",
  "main",
  "header",
  "footer",
  "nav",
  "aside",
  "figure",
  "figcaption",
  "details",
  "summary",
].join(",");

const OVERRIDE_ATTR = "data-reader-center-background-overridden";
const ORIGINAL_VALUE_ATTR = "data-reader-center-original-background-color";
const ORIGINAL_PRIORITY_ATTR = "data-reader-center-original-background-priority";

function isTransparentBackground(value: string): boolean {
  const normalized = (value || "").replace(/\s+/g, "").toLowerCase();
  return (
    !normalized ||
    normalized === "transparent" ||
    normalized === "rgba(0,0,0,0)" ||
    normalized === "rgb(0 0 0/0)" ||
    normalized === "rgba(0,0,0,0.0)"
  );
}

function restoreBackground(element: HTMLElement): boolean {
  if (element.getAttribute(OVERRIDE_ATTR) !== "yes") return false;

  const originalValue = element.getAttribute(ORIGINAL_VALUE_ATTR) || "";
  const originalPriority = element.getAttribute(ORIGINAL_PRIORITY_ATTR) || "";
  if (originalValue) {
    element.style.setProperty(
      "background-color",
      originalValue,
      originalPriority
    );
  } else {
    element.style.removeProperty("background-color");
  }

  element.removeAttribute(OVERRIDE_ATTR);
  element.removeAttribute(ORIGINAL_VALUE_ATTR);
  element.removeAttribute(ORIGINAL_PRIORITY_ATTR);
  return true;
}

export function applyReaderThemeBackgroundPolicy(
  doc: Document,
  enabled: boolean
): number {
  const view = doc.defaultView;
  if (!view) return 0;

  const elements = Array.from(
    doc.querySelectorAll<HTMLElement>(TARGET_SELECTOR)
  );
  let changed = 0;

  if (!enabled) {
    for (const element of elements) {
      if (restoreBackground(element)) changed += 1;
    }
    return changed;
  }

  for (const element of elements) {
    if (element.getAttribute(OVERRIDE_ATTR) === "yes") continue;
    const computed = view.getComputedStyle(element).backgroundColor;
    if (isTransparentBackground(computed)) continue;

    element.setAttribute(
      ORIGINAL_VALUE_ATTR,
      element.style.getPropertyValue("background-color") || ""
    );
    element.setAttribute(
      ORIGINAL_PRIORITY_ATTR,
      element.style.getPropertyPriority("background-color") || ""
    );
    element.setAttribute(OVERRIDE_ATTR, "yes");
    element.style.setProperty("background-color", "transparent", "important");
    changed += 1;
  }

  return changed;
}
