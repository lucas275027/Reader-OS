import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const READER_V4_CONVERGENCE_MARKER = "Reader OS V4.1 Semantic Convergence";

export const READER_V4_CONVERGENCE_FILES = {
  library: "src/pages/manager/readerUiLibraryV4.css",
  knowledge: "src/pages/manager/readerUiKnowledgeV4.css",
  reader: "src/pages/reader/readerUiReaderFoundationV4.css",
};

const libraryConvergence = `
/* ${READER_V4_CONVERGENCE_MARKER} · Library */
.reader-os-app.ros-library-shell:not(.is-knowledge-center) {
  background-image: none;
}

.reader-os-app.ros-library-shell:not(.is-knowledge-center) .book-list-container-parent {
  background-image: none;
  background-color: transparent;
}

@media (min-width: 1280px) {
  .reader-os-app.ros-library-shell:not(.is-knowledge-center) > .header {
    gap: 8px;
  }

  .reader-os-app.ros-library-shell:not(.is-knowledge-center) > .header .header-search-container {
    width: clamp(220px, 18vw, 280px);
    max-width: 280px;
  }

  .reader-os-app.ros-library-shell:not(.is-knowledge-center) .book-list-header-right {
    gap: 8px;
    padding-inline-start: 8px;
  }

  .reader-os-app.ros-library-shell:not(.is-knowledge-center) .reader-center-library-status-filter {
    min-width: 104px;
  }
}
`;

const knowledgeConvergence = `
/* ${READER_V4_CONVERGENCE_MARKER} · Knowledge low-data composition */
.reader-os-app.is-knowledge-center .reader-center-knowledge-placeholder,
.reader-os-app.is-knowledge-center .reader-center-note-empty-state {
  width: min(100%, 960px);
  min-height: clamp(280px, 40vh, 420px);
  margin-inline: auto;
}

.reader-os-app.is-knowledge-center .reader-center-knowledge-card-grid:has(> .reader-center-knowledge-card-tile:only-child) {
  width: min(100%, 920px);
  margin-inline: auto;
  grid-template-columns: minmax(0, 1fr);
}

.reader-os-app.is-knowledge-center .reader-center-knowledge-card-grid:has(> .reader-center-knowledge-card-tile:nth-child(2):last-child) {
  width: min(100%, 1120px);
  margin-inline: auto;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.reader-os-app.is-knowledge-center .reader-center-knowledge-excerpt-list:has(> :only-child) {
  width: min(100%, 1080px);
  margin-inline: auto;
}

/* Legacy note-list width is more specific than the original V4 card rule.
 * This selector intentionally matches that owner boundary without priority overrides. */
.reader-os-app.is-knowledge-center .note-list-container-parent .card-list-item {
  width: min(440px, calc(100% - 16px));
}

.reader-os-app.is-knowledge-center .card-list-container:has(> .card-list-item:only-child) {
  justify-content: center;
}

@media (max-width: 820px) {
  .reader-os-app.is-knowledge-center .reader-center-knowledge-card-grid:has(> .reader-center-knowledge-card-tile:nth-child(2):last-child) {
    grid-template-columns: minmax(0, 1fr);
  }

  .reader-os-app.is-knowledge-center .note-list-container-parent .card-list-item {
    width: calc(100% - 8px);
  }
}
`;

const readerConvergence = `
/* ${READER_V4_CONVERGENCE_MARKER} · Reader Shell */
.reader-center-context-panel[data-reader-context-presentation="floating"] {
  border: 1px solid var(--ros-border-soft, var(--background-modifier-border));
  border-radius: 14px;
  background: var(--ros-surface-1, var(--background-primary));
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.18);
}

.reader-center-context-panel[data-reader-context-presentation="drawer"],
.reader-center-context-panel[data-reader-context-presentation="sheet"] {
  border-color: var(--ros-border-soft, var(--background-modifier-border));
  background: var(--ros-surface-1, var(--background-primary));
}

.reader-center-quick-menu {
  border: 1px solid var(--ros-border-soft, var(--background-modifier-border));
  border-radius: 12px;
  background: var(--ros-surface-1, var(--background-primary));
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.16);
}

.reader-center-context-scrim {
  background: rgba(0, 0, 0, 0.28);
}
`;

const blocks = {
  [READER_V4_CONVERGENCE_FILES.library]: libraryConvergence,
  [READER_V4_CONVERGENCE_FILES.knowledge]: knowledgeConvergence,
  [READER_V4_CONVERGENCE_FILES.reader]: readerConvergence,
};

export function snapshotReaderV4ConvergenceOwners(koodoRoot) {
  const snapshot = new Map();
  for (const relative of Object.values(READER_V4_CONVERGENCE_FILES)) {
    const target = join(koodoRoot, relative);
    if (!existsSync(target)) {
      throw new Error(`Reader V4 convergence owner is missing: ${relative}`);
    }
    snapshot.set(relative, readFileSync(target, "utf8"));
  }
  return snapshot;
}

export function restoreReaderV4ConvergenceOwners(koodoRoot, snapshot) {
  for (const [relative, content] of snapshot.entries()) {
    writeFileSync(join(koodoRoot, relative), content, "utf8");
  }
}

export function applyReaderV4ConvergenceAssets(koodoRoot) {
  const changed = [];
  for (const [relative, block] of Object.entries(blocks)) {
    const target = join(koodoRoot, relative);
    if (!existsSync(target)) {
      throw new Error(`Reader V4 convergence owner is missing: ${relative}`);
    }
    const current = readFileSync(target, "utf8");
    if (current.includes(READER_V4_CONVERGENCE_MARKER)) continue;
    writeFileSync(target, `${current.trimEnd()}\n${block}`, "utf8");
    changed.push(relative);
  }
  return changed;
}
