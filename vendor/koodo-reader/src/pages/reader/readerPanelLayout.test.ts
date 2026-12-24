import fs from "fs";
import path from "path";
import { readCssWithImports } from "../../testUtils/readCssWithImports";

declare const describe: any;
declare const it: any;
declare const expect: any;

const readerCss = readCssWithImports(path.join(__dirname, "index.css"));
const readerSource = fs.readFileSync(path.join(__dirname, "component.tsx"), "utf8");
const readerReducerSource = fs.readFileSync(
  path.join(__dirname, "../../store/reducers/reader.tsx"),
  "utf8"
);
const navigationPanelSource = fs.readFileSync(
  path.join(__dirname, "../../containers/panels/navigationPanel/component.tsx"),
  "utf8"
);
const settingPanelSource = fs.readFileSync(
  path.join(__dirname, "../../containers/panels/settingPanel/component.tsx"),
  "utf8"
);
const speechSource = fs.readFileSync(
  path.join(__dirname, "../../components/dialogs/speechDialog/component.tsx"),
  "utf8"
);
const speechCss = fs.readFileSync(
  path.join(__dirname, "../../components/dialogs/speechDialog/speechDialog.css"),
  "utf8"
);
const viewerCss = fs.readFileSync(
  path.join(__dirname, "../../containers/viewer/index.css"),
  "utf8"
);
const backgroundCss = fs.readFileSync(
  path.join(__dirname, "../../components/background/background.css"),
  "utf8"
);
const backgroundSource = fs.readFileSync(
  path.join(__dirname, "../../components/background/component.tsx"),
  "utf8"
);
const navigationCss = fs.readFileSync(
  path.join(
    __dirname,
    "../../containers/panels/navigationPanel/navigationPanel.css"
  ),
  "utf8"
);
const settingCss = fs.readFileSync(
  path.join(__dirname, "../../containers/panels/settingPanel/settingPanel.css"),
  "utf8"
);

const ruleFor = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Array.from(
    readerCss.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "g")),
    (match) => match[1]
  ).join("\n");
};

const ruleFrom = (css: string, selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  return match?.[1] || "";
};

const rulesFrom = (css: string, selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Array.from(
    css.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "g")),
    (match) => match[1]
  ).join("\n");
};

describe("Reader Center context-panel shell layout", () => {
  it("uses the WeRead shell for the reading card, persistent circles and page controls", () => {
    const viewer = ruleFor(".viewer");
    const page = ruleFrom(viewerCss, ".html-viewer-page");
    const menu = ruleFor(".reader-center-quick-menu");
    const menuItem = ruleFor(".reader-center-quick-menu-item");
    const previous = ruleFor(".previous-chapter-single-container");
    const pageControls = ruleFor(
      ".viewer .previous-chapter-single-container,\n.viewer .next-chapter-single-container"
    );

    expect(viewer).toContain("background: #f5f6f8");
    expect(viewer).toContain("overflow: hidden");
    expect(page).toContain("--reader-center-shell-margin");
    expect(page).toContain("border-radius: 16px");
    expect(menu).toContain("background: transparent");
    expect(menuItem).toContain("border-radius: 50%");
    expect(previous).toContain("--reader-center-shell-margin");
    expect(pageControls).toContain("color: var(--reader-center-stage-foreground");
    expect(pageControls).toContain("background: var(--reader-center-control-background");
  });

  it("renders one shared context panel instead of independent navigation/settings stacks", () => {
    expect(readerSource).toContain(
      'className={`reader-center-context-panel reader-center-context-panel--${this.state.activeReadingMenuItem}`}'
    );
    expect(readerSource).toContain('role="dialog"');
    expect(readerSource).toContain('aria-labelledby="reader-center-context-panel-title"');
    expect(readerSource).not.toContain('className="navigation-panel-container"');
    expect(readerSource).not.toContain('className="setting-panel-container"');
    expect(readerSource).not.toContain('className="progress-panel-container"');
    expect(readerSource).not.toContain('className="operation-panel-container"');
  });

  it("keeps the shared context panel overlay-sized on desktop and narrow panes", () => {
    const contextPanel = ruleFor(".reader-center-context-panel");
    expect(contextPanel).toContain("position: absolute");
    expect(contextPanel).toContain("width: 388px");
    expect(contextPanel).toContain("max-width: calc(100vw - 112px)");
    expect(contextPanel).toContain("right: var(--reader-center-panel-offset)");
    expect(contextPanel).toContain("border-radius: 18px");

    expect(readerCss).toMatch(
      /@media \(max-width: 759px\)[\s\S]*?\.reader-center-context-panel\s*\{[\s\S]*?width:\s*min\(92vw, 420px\);[\s\S]*?right:\s*64px;/
    );
  });

  it("lets reused panel content inherit the shared overlay theme", () => {
    const contextBody = ruleFor(".reader-center-context-panel-body");
    const navigationPanel = ruleFrom(navigationCss, ".navigation-panel");
    const navigationScrollbar = ruleFrom(
      navigationCss,
      ".navigation-body::-webkit-scrollbar"
    );
    const settingScrollbar = ruleFrom(
      settingCss,
      ".setting-panel::-webkit-scrollbar"
    );

    expect(contextBody).toContain("overflow: auto");
    expect(navigationPanel).toContain("background: transparent");
    expect(navigationPanel).toContain("color: inherit");
    expect(navigationScrollbar).toContain("width: 6px");
    expect(settingScrollbar).toContain("width: 6px");
    const embeddedNavigation = ruleFrom(
      navigationCss,
      ".reader-center-navigation-embedded"
    );
    expect(embeddedNavigation).toContain("height: 100%");
    expect(embeddedNavigation).toContain("background: transparent");
  });

  it("embeds speech in the shared context flow and gives it a close bridge", () => {
    expect(readerSource).toMatch(
      /<SpeechDialog[\s\S]*?embedded[\s\S]*?onRequestClose=\{this\.closeReaderContextPanel\}/
    );
    expect(speechSource).toContain("reader-center-speech-dialog-embedded");
    expect(speechSource).toContain("this.requestClose()");
    expect(speechSource).toContain("this.props.onRequestClose");
    const embedded = ruleFrom(speechCss, ".reader-center-speech-dialog-embedded");
    expect(embedded).toContain("width: 100%");
  });

  it("uses exactly the approved six quick-rail jobs and moves fullscreen into More", () => {
    const labels = ["目录", "AI", "笔记", "朗读", "外观", "更多"];
    let cursor = -1;
    for (const label of labels) {
      const next = readerSource.indexOf(`aria-label="${label}"`, cursor + 1);
      expect(next).toBeGreaterThan(cursor);
      cursor = next;
    }
    expect(readerSource).not.toContain('handleReadingMenuItem("progress")');
    expect(readerSource).toContain('<OperationPanel variant="fullscreen" />');
    expect(readerSource.indexOf('<OperationPanel variant="fullscreen" />')).toBeLessThan(
      readerSource.indexOf('private getContextPanelTitle()')
    );
  });

  it("keeps progress passive at the bottom instead of owning the quick rail", () => {
    const passive = ruleFor(".reader-center-passive-progress");
    const popover = ruleFor(".reader-center-progress-popover");
    expect(readerSource).toContain('className="reader-center-passive-progress"');
    expect(readerSource).toContain('className="reader-center-progress-popover"');
    expect(passive).toContain("bottom:");
    expect(passive).toContain("left: 50%");
    expect(popover).toContain("bottom:");
    expect(popover).toContain("left: 50%");
    expect(readerSource).not.toContain('aria-label="进度"');
  });

  it("keeps the EPUB page surface under the book renderer's control", () => {
    const paginatedPage = ruleFrom(viewerCss, ".html-viewer-page");
    const scrollingCard = ruleFrom(backgroundCss, ".viewer .background-box1");

    expect(paginatedPage).not.toContain("background-color");
    expect(scrollingCard).toContain("--reader-center-page-background");
  });

  it("preserves the layered book depth inside the WeRead shell", () => {
    const backCover = rulesFrom(backgroundCss, ".viewer .background-box1");
    const middleLeaf = rulesFrom(backgroundCss, ".viewer .background-box2");
    const topLeaf = rulesFrom(backgroundCss, ".viewer .background-box3");

    expect(backCover).toContain("left: var(--reader-center-shell-margin)");
    expect(middleLeaf).toContain("--reader-center-shell-margin) + 2px");
    expect(topLeaf).toContain("--reader-center-shell-margin) + 4px");
  });

  it("keeps the reading palette independent from the application and OS skin", () => {
    expect(readerReducerSource).not.toContain(
      'ConfigService.getReaderConfig("appSkin")'
    );
    expect(readerReducerSource).not.toContain(
      'ConfigService.getReaderConfig("isOSNight")'
    );
    expect(backgroundSource).not.toContain(
      'ConfigService.getReaderConfig("appSkin")'
    );
    expect(backgroundSource).not.toContain(
      'ConfigService.getReaderConfig("isOSNight")'
    );
  });

  it("exposes navigation modes as a real tab set", () => {
    expect(navigationPanelSource).toContain('role="tablist"');
    expect(navigationPanelSource).toContain('role="tab"');
    expect(navigationPanelSource).toContain("aria-selected=");
    expect(navigationPanelSource).toContain("aria-controls=");
    expect(navigationPanelSource).toContain("handleNavigationTabKeyDown");
    expect(navigationPanelSource).toContain('role="tabpanel"');
  });

  it("ignores persisted legacy panel locks so overlays never resize reading content", () => {
    expect(readerReducerSource).toContain("isNavLocked: false");
    expect(readerReducerSource).toContain("isSettingLocked: false");
    expect(readerReducerSource).not.toContain(
      'isNavLocked: ConfigService.getReaderConfig("isNavLocked") === "yes"'
    );
    expect(readerReducerSource).not.toContain(
      'isSettingLocked: ConfigService.getReaderConfig("isSettingLocked") === "yes"'
    );
  });

  it("removes legacy lock affordances and keeps advanced reader tools in More", () => {
    expect(navigationPanelSource).not.toContain("nav-lock-icon");
    expect(settingPanelSource).not.toContain('className="icon-lock lock-icon"');
    expect(settingPanelSource).not.toContain('className="icon-unlock lock-icon"');
    expect(readerSource).not.toContain("reader-zoom-in-icon-container");
    expect(readerSource).not.toContain('className="reader-setting-icon-container"');
    expect(readerSource).toContain("reader-center-more-actions");
  });
});
