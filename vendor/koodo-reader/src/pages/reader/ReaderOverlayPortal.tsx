import { getReaderAppearance } from "../manager/readerAppearance";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { observeReaderUiTheme, readSystemPrefersDark, resolveReaderUiTheme } from "../manager/readerUiTheme";
import React from "react";
import { createPortal } from "react-dom";
import { ensureReaderOverlayRoot } from "../manager/readerOverlayFoundationV4";
export default function ReaderOverlayPortal({children, theme, style}: {children: React.ReactNode; theme?: string; style?: React.CSSProperties}) {
  const [, refresh] = React.useReducer(value => value + 1, 0);
  React.useEffect(() => observeReaderUiTheme(refresh), []);
  const currentTheme = theme || getReaderAppearance();
  const source = document.querySelector(".viewer");
  const root = ensureReaderOverlayRoot(document, source);
  return createPortal(<div className="ros-reader-overlay" data-reader-ui-theme={currentTheme} style={style}>{children}</div>, root);
}
