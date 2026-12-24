import React from "react";
import {ReaderUiRoot} from "./reader-ui/ReaderUiRoot";
const UiQualification = React.lazy(() => import("./reader-ui/Qualification"));
const isUiQualification = new URLSearchParams(window.location.search).get("reader-ui-foundation") === "1";
import ReactDOM from "react-dom";
import "./reader-ui/layers.css";
export { Grid as ReaderFlowstackGridFoundation } from "@flowstack-ui/brick";
import "@flowstack-ui/brick/styles.css";
import "./assets/styles/reset.css";
import "./assets/styles/global.css";
import "./assets/styles/style.css";
import { Provider } from "react-redux";
import "./i18n";
import store from "./store";
import Router from "./router/index";
import StyleUtil from "./utils/reader/styleUtil";
import DatabaseService from "./utils/storage/databaseService";
import { ConfigService } from "./assets/lib/kookit-extra-browser.min";
import { installReaderCenterHostBridge } from "./utils/reader/readerCenterHostBridge";
import {
  initSystemFont,
  initTheme,
  applyCustomSystemCSS,
  applyAppBackgroundImage,
} from "./utils/reader/launchUtil";
import { migrateConfig } from "./utils/common";
import { shouldRenderLibraryV3VisualFixture, shouldRenderKnowledgeCenterV3VisualFixture, shouldRenderReaderV3VisualFixture, resolveKnowledgeCenterV3VisualTheme } from "./utils/reader/visualFixtureQuery";
const LibraryVisualFixture = React.lazy(() => import("./pages/manager/libraryV3/LibraryVisualFixture"));
const KnowledgeCenterVisualFixture = React.lazy(() => import("./components/readerKnowledgeCenter/KnowledgeCenterVisualFixture"));
const ReaderVisualFixture = React.lazy(() => import("./pages/reader/ReaderVisualFixture"));

const isLibraryV3VisualFixture = shouldRenderLibraryV3VisualFixture();
const isKnowledgeCenterV3VisualFixture =
  shouldRenderKnowledgeCenterV3VisualFixture();
const isReaderShellV3VisualFixture = shouldRenderReaderV3VisualFixture();
const isReaderV3VisualFixture =
  isLibraryV3VisualFixture ||
  isKnowledgeCenterV3VisualFixture ||
  isReaderShellV3VisualFixture;
if (!isReaderV3VisualFixture) {
  initTheme();
  initSystemFont();
  migrateConfig();
  applyCustomSystemCSS();
  applyAppBackgroundImage();
  installReaderCenterHostBridge(DatabaseService, ConfigService);
}
const container = document.getElementById("root")!;
ReactDOM.render(
  <React.Suspense fallback={null}>{isUiQualification ? <UiQualification/> : isLibraryV3VisualFixture ? (
    <div className="reader-os-app" data-reader-ui-theme="light">
      <LibraryVisualFixture />
    </div>
  ) : isKnowledgeCenterV3VisualFixture ? (
    <div
      className="reader-os-app is-knowledge-center"
      data-reader-ui-theme={resolveKnowledgeCenterV3VisualTheme()}
    >
      <KnowledgeCenterVisualFixture />
    </div>
  ) : isReaderShellV3VisualFixture ? (
    <ReaderVisualFixture />
  ) : (
    <Provider store={store}>
      <ReaderUiRoot><Router /></ReaderUiRoot>
    </Provider>
  )}</React.Suspense>,
  container
);
if (!isReaderV3VisualFixture) {
  StyleUtil.applyTheme();
}
