import {
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(scriptRoot, "..");

export const READER_V4_SELECTION_MARKER = "Reader OS V4.1 Selection Action Bar";
export const READER_V4_SELECT_BOOK_OWNER = "src/components/selectBook/component.tsx";
export const READER_V4_SELECTION_COMPONENT_OWNER =
  "src/components/selectBook/ReaderSelectionActionBarV4.tsx";
export const READER_V4_SELECTION_LIBRARY_OWNER =
  "src/pages/manager/readerUiLibraryV4.css";
export const READER_V4_MANAGER_FEEDBACK_OWNER = "src/pages/manager/component.tsx";
export const READER_V4_DELETE_FEEDBACK_OWNER =
  "src/components/dialogs/deleteDialog/component.tsx";
export const READER_V4_MORE_ACTION_FEEDBACK_OWNER =
  "src/components/dialogs/moreAction/component.tsx";

const componentSourcePath = resolve(
  workspaceRoot,
  "component-foundation",
  "ReaderSelectionActionBarV4.tsx",
);
const componentCssPath = resolve(
  workspaceRoot,
  "component-foundation",
  "readerSelectionActionBarV4.css",
);

const owners = [
  READER_V4_SELECT_BOOK_OWNER,
  READER_V4_SELECTION_COMPONENT_OWNER,
  READER_V4_SELECTION_LIBRARY_OWNER,
  READER_V4_MANAGER_FEEDBACK_OWNER,
  READER_V4_DELETE_FEEDBACK_OWNER,
  READER_V4_MORE_ACTION_FEEDBACK_OWNER,
];

const legacyStart = "        {this.props.isSelectBook && (";
const legacyEnd = "\n          </>\n        )}\n      </div>";
const selectionImport =
  'import ReaderSelectionActionBarV4 from "./ReaderSelectionActionBarV4";';

function stripMigratedImports(source) {
  return source
    .replace(/import \{ Trans \} from "react-i18next";\r?\n/u, "")
    .replace(/import toast from "react-hot-toast";\r?\n/u, "")
    .replace(
      /import \{\r?\n\s*exportBooks,\r?\n\s*exportDictionaryHistory,\r?\n\s*exportHighlights,\r?\n\s*exportNotes,\r?\n\} from "\.\.\/\.\.\/utils\/file\/export";\r?\n/u,
      "",
    )
    .replace(/import BookUtil from "\.\.\/\.\.\/utils\/file\/bookUtil";\r?\n/u, "")
    .replace(
      /import DatabaseService from "\.\.\/\.\.\/utils\/storage\/databaseService";\r?\n/u,
      "",
    )
    .replace(/import \{ preCacheAllBooks \} from "\.\.\/\.\.\/utils\/common";\r?\n/u, "");
}

function ensureSelectionImport(source) {
  if (source.includes(selectionImport)) return source;
  const cssImport = 'import "./selectBook.css";';
  if (!source.includes(cssImport)) {
    throw new Error("Reader selection migration import anchor is missing.");
  }
  return source.replace(cssImport, `${cssImport}\n${selectionImport}`);
}

export function transformSelectBookForReaderSelection(source) {
  if (
    source.includes(selectionImport) &&
    source.includes("<ReaderSelectionActionBarV4") &&
    !source.includes("select-more-actions-container")
  ) {
    return source;
  }

  const start = source.indexOf(legacyStart);
  if (start < 0) {
    throw new Error("Reader selection block anchor is missing: start.");
  }
  const end = source.indexOf(legacyEnd, start);
  if (end < 0) {
    throw new Error("Reader selection block anchor is missing: end.");
  }

  const replacement = `        {this.props.isSelectBook && (\n          <ReaderSelectionActionBarV4\n            books={this.props.books}\n            visibleBooks={this.handleFilterShelfBook(this.props.books)}\n            selectedBooks={this.props.selectedBooks}\n            searchResults={this.props.searchResults}\n            isSearch={this.props.isSearch}\n            handleSelectBook={this.props.handleSelectBook}\n            handleSelectedBooks={this.props.handleSelectedBooks}\n            handleAddDialog={this.props.handleAddDialog}\n            handleDeleteDialog={this.props.handleDeleteDialog}\n            t={this.props.t}\n          />\n        )}`;

  const afterSelection = end + legacyEnd.indexOf("\n      </div>");
  let transformed = `${source.slice(0, start)}${replacement}${source.slice(afterSelection)}`;
  transformed = stripMigratedImports(transformed);
  transformed = ensureSelectionImport(transformed);
  return transformed;
}

function replaceDefaultToastImport(source, feedbackImport) {
  if (source.includes(feedbackImport)) return source;
  if (!source.includes('import toast from "react-hot-toast";')) {
    throw new Error("Reader feedback migration toast import anchor is missing.");
  }
  return source.replace('import toast from "react-hot-toast";', feedbackImport);
}

export function migrateManagerFeedback(source) {
  const feedbackImport =
    'import toast, { ReaderFeedbackHost } from "./readerFeedbackFoundationV4";';
  if (
    source.includes(feedbackImport) &&
    source.includes("<ReaderFeedbackHost />") &&
    !source.includes("react-hot-toast")
  ) {
    return source;
  }

  let transformed = source;
  transformed = transformed.replace(
    /import \{ Toaster \} from "react-hot-toast";\r?\n/u,
    "",
  );
  transformed = replaceDefaultToastImport(transformed, feedbackImport);
  const toasterPattern = /<Toaster\b[\s\S]*?\/>/u;
  if (!toasterPattern.test(transformed)) {
    throw new Error("Reader feedback migration Manager Toaster anchor is missing.");
  }
  transformed = transformed.replace(toasterPattern, "<ReaderFeedbackHost />");
  return transformed;
}

export function migrateDeleteDialogFeedback(source) {
  // The replacement task owns its inline feedback and no longer imports toast.
  if (/import \{ BookRemovalPanel \} from ['"]\.\.\/\.\.\/\.\.\/reader-ui\/library\/BookRemovalPanel['"]/u.test(source) &&
      source.includes("<BookRemovalPanel") && !source.includes("react-hot-toast")) return source;
  return replaceDefaultToastImport(
    source,
    'import toast from "../../../pages/manager/readerFeedbackFoundationV4";',
  );
}

export function migrateMoreActionFeedback(source) {
  return replaceDefaultToastImport(
    source,
    'import toast from "../../../pages/manager/readerFeedbackFoundationV4";',
  );
}

export function snapshotReaderV4ComponentMigrationOwners(koodoRoot) {
  for (const required of [
    READER_V4_SELECT_BOOK_OWNER,
    READER_V4_SELECTION_LIBRARY_OWNER,
    READER_V4_MANAGER_FEEDBACK_OWNER,
    READER_V4_DELETE_FEEDBACK_OWNER,
    READER_V4_MORE_ACTION_FEEDBACK_OWNER,
  ]) {
    if (!existsSync(join(koodoRoot, required))) {
      throw new Error(`Reader V4 component migration owner is missing: ${required}`);
    }
  }
  const snapshot = new Map();
  for (const relative of owners) {
    const target = join(koodoRoot, relative);
    snapshot.set(relative, {
      existed: existsSync(target),
      content: existsSync(target) ? readFileSync(target, "utf8") : null,
    });
  }
  return snapshot;
}

export function restoreReaderV4ComponentMigrationOwners(koodoRoot, snapshot) {
  for (const [relative, state] of snapshot.entries()) {
    const target = join(koodoRoot, relative);
    if (state.existed) {
      writeFileSync(target, state.content, "utf8");
    } else {
      rmSync(target, { force: true });
    }
  }
}

function stageTransformedOwner(koodoRoot, relative, transform, changed) {
  const target = join(koodoRoot, relative);
  const current = readFileSync(target, "utf8");
  const transformed = transform(current);
  if (transformed !== current) {
    writeFileSync(target, transformed, "utf8");
    changed.push(relative);
  }
}

export function applyReaderV4ComponentMigrations(koodoRoot) {
  const snapshot = snapshotReaderV4ComponentMigrationOwners(koodoRoot);
  try {
    return stageReaderV4ComponentMigrations(koodoRoot);
  } catch (error) {
    restoreReaderV4ComponentMigrationOwners(koodoRoot, snapshot);
    throw error;
  }
}

function stageReaderV4ComponentMigrations(koodoRoot) {
  const selectBookTarget = join(koodoRoot, READER_V4_SELECT_BOOK_OWNER);
  const componentTarget = join(koodoRoot, READER_V4_SELECTION_COMPONENT_OWNER);
  const libraryTarget = join(koodoRoot, READER_V4_SELECTION_LIBRARY_OWNER);
  for (const required of [
    selectBookTarget,
    libraryTarget,
    join(koodoRoot, READER_V4_MANAGER_FEEDBACK_OWNER),
    join(koodoRoot, READER_V4_DELETE_FEEDBACK_OWNER),
    join(koodoRoot, READER_V4_MORE_ACTION_FEEDBACK_OWNER),
  ]) {
    if (!existsSync(required)) {
      throw new Error(`Reader V4 component migration owner is missing: ${required}`);
    }
  }

  const changed = [];
  const currentSelectBook = readFileSync(selectBookTarget, "utf8");
  const transformedSelectBook = transformSelectBookForReaderSelection(currentSelectBook);
  if (transformedSelectBook !== currentSelectBook) {
    writeFileSync(selectBookTarget, transformedSelectBook, "utf8");
    changed.push(READER_V4_SELECT_BOOK_OWNER);
  }

  const componentSource = readFileSync(componentSourcePath, "utf8");
  const currentComponent = existsSync(componentTarget)
    ? readFileSync(componentTarget, "utf8")
    : null;
  if (currentComponent !== componentSource) {
    writeFileSync(componentTarget, componentSource, "utf8");
    changed.push(READER_V4_SELECTION_COMPONENT_OWNER);
  }

  const componentCss = readFileSync(componentCssPath, "utf8").trimEnd();
  const currentLibrary = readFileSync(libraryTarget, "utf8");
  if (!currentLibrary.includes(READER_V4_SELECTION_MARKER)) {
    writeFileSync(
      libraryTarget,
      `${currentLibrary.trimEnd()}\n\n/* ${READER_V4_SELECTION_MARKER} */\n${componentCss}\n`,
      "utf8",
    );
    changed.push(READER_V4_SELECTION_LIBRARY_OWNER);
  }

  stageTransformedOwner(
    koodoRoot,
    READER_V4_MANAGER_FEEDBACK_OWNER,
    migrateManagerFeedback,
    changed,
  );
  stageTransformedOwner(
    koodoRoot,
    READER_V4_DELETE_FEEDBACK_OWNER,
    migrateDeleteDialogFeedback,
    changed,
  );
  stageTransformedOwner(
    koodoRoot,
    READER_V4_MORE_ACTION_FEEDBACK_OWNER,
    migrateMoreActionFeedback,
    changed,
  );

  return changed;
}
