import { getIframeDoc } from "./docUtil";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { applyThemeColor, removeThemeColor } from "./themeUtil";
import { StyleHelper } from "../../assets/lib/kookit.min";
import FontUtil from "../file/fontUtil";
import { applyReaderThemeBackgroundPolicy } from "./themeBackgroundPolicy";

class styleUtil {
  private static normalizeFontStack(...values: unknown[]): string {
    const stack: string[] = [];
    for (const value of values) {
      if (typeof value !== "string") continue;
      for (const part of value.split(",")) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        const quoted =
          (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
          (trimmed.startsWith("'") && trimmed.endsWith("'"));
        const normalized = quoted
          ? trimmed
          : /[\s,]/.test(trimmed)
            ? `"${trimmed.replace(/["\\]/g, "\\$&")}"`
            : trimmed;
        if (!stack.includes(normalized)) stack.push(normalized);
      }
    }
    stack.push("sans-serif");
    return stack.join(", ");
  }

  private static getReaderFontOverrideCss(): string {
    const fontFamily = ConfigService.getReaderConfig("fontFamily");
    const subFontFamily = ConfigService.getReaderConfig("subFontFamily");
    if (!fontFamily && !subFontFamily) return "";
    const stack = this.normalizeFontStack(fontFamily, subFontFamily);
    // EPUB styles are loaded into the same document and some books assign a
    // font to every paragraph.  Keep the user's reader choice authoritative
    // while retaining a browser fallback for unavailable local fonts.
    return `body, body * { font-family: ${stack} !important; }`;
  }

  // add default css for iframe
  static addDefaultCss(bookKey: string) {
    let doc = getIframeDoc("ANY")[0];
    if (!doc) return;
    if (!doc.head) {
      return;
    }
    //get style with id of default-style
    let styleElement = doc.getElementById("default-style");
    if (styleElement) {
      styleElement.textContent = this.getDefaultCss(bookKey);
    } else {
      let css = this.getDefaultCss(bookKey);
      let style = doc.createElement("style");
      style.id = "default-style";
      style.textContent = css;
      doc.head.appendChild(style);
    }
    // inject custom book CSS if enabled
    let customCssElement = doc.getElementById("custom-book-style");
    const isCustomBookCSS =
      ConfigService.getReaderConfig("isCustomBookCSS") === "yes";
    const customBookCSS = ConfigService.getReaderConfig("customBookCSS") || "";
    if (isCustomBookCSS && customBookCSS) {
      if (customCssElement) {
        customCssElement.textContent = customBookCSS;
      } else {
        let customStyle = doc.createElement("style");
        customStyle.id = "custom-book-style";
        customStyle.textContent = customBookCSS;
        doc.head.appendChild(customStyle);
      }
    } else if (customCssElement) {
      customCssElement.textContent = "";
    }

    // The generated Kookit stylesheet already asks authored backgrounds to be
    // transparent whenever the reader owns the page/text theme. Some EPUBs
    // still win the author cascade with inline or later !important rules.
    // Neutralize only those residual background colors after the cascade has
    // been computed; do not touch width/display/position or image content.
    // If custom book CSS is enabled, leave the surface entirely under the
    // user's control and restore any previous reader-owned override.
    const readerOwnsSurface =
      ConfigService.getReaderConfig("isOverwriteBackground") === "yes" ||
      Boolean(ConfigService.getReaderConfig("backgroundColor")) ||
      Boolean(ConfigService.getReaderConfig("textColor"));
    applyReaderThemeBackgroundPolicy(
      doc,
      readerOwnsSurface && !(isCustomBookCSS && customBookCSS)
    );

    // Append this after book CSS so a book-level font declaration cannot
    // silently override the reader setting.  The element is updated on every
    // render and therefore also handles an already-open book after a change.
    const readerFontElement = doc.getElementById(
      "reader-center-font-override"
    );
    const readerFontCss = this.getReaderFontOverrideCss();
    if (readerFontCss) {
      if (readerFontElement) {
        readerFontElement.textContent = readerFontCss;
      } else {
        const fontStyle = doc.createElement("style");
        fontStyle.id = "reader-center-font-override";
        fontStyle.textContent = readerFontCss;
        doc.head.appendChild(fontStyle);
      }
    } else if (readerFontElement) {
      readerFontElement.textContent = "";
    }
  }
  // get default css for iframe
  static getDefaultCss(bookKey: string) {
    return StyleHelper.getDefaultCss(ConfigService, bookKey);
  }

  static async applyReaderFonts(rendition: any): Promise<void> {
    if (!rendition?.displayFontUrl) return;

    const fontName = ConfigService.getReaderConfig("fontFamily");
    const subFontName = ConfigService.getReaderConfig("subFontFamily");

    for (const font of [fontName, subFontName]) {
      if (!font || !FontUtil.isCustomFont(font)) continue;
      try {
        const url = await FontUtil.getFontUrl(font);
        if (url) await rendition.displayFontUrl(font, url);
      } catch (error) {
        // A broken font must never leave the reader blank. The injected CSS
        // keeps its sans-serif fallback and the book remains readable.
        console.warn("Reader Center could not load custom reader font", error);
      }
    }
  }

  static applyTheme() {
    const themeColor = ConfigService.getReaderConfig("themeColor");
    if (themeColor && themeColor !== "default") {
      applyThemeColor(themeColor);
    } else {
      removeThemeColor();
    }
  }
}

export default styleUtil;
