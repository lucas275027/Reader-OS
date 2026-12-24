import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const managerRoot = path.join(workspaceRoot, "vendor/koodo-reader/src/pages/manager");
const readerRoot = path.join(workspaceRoot, "vendor/koodo-reader/src/pages/reader");
const managerComponent = path.join(managerRoot, "component.tsx");
const readerEntry = path.join(readerRoot, "index.css");

const FINAL_V4_OWNER = /readerUi(?:FoundationV4|LibraryV4|KnowledgeV4|LegacyBoundaryV4|ReaderFoundationV4|ReaderLegacyBoundaryV4)\.css$/u;
const LEGACY_V4_OWNER = /LegacyBoundaryV4\.css$/u;

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function cssImportsFromTsx(file) {
  const source = read(file);
  const imports = [];
  const pattern = /import\s+["'](.+?\.css)["'];?/gu;
  for (const match of source.matchAll(pattern)) {
    imports.push(path.resolve(path.dirname(file), match[1]));
  }
  return imports;
}

function cssImportsFromCss(file) {
  const source = read(file);
  const imports = [];
  const pattern = /@import\s+(?:url\()?\s*["'](.+?\.css)["']\s*\)?\s*;/gu;
  for (const match of source.matchAll(pattern)) {
    imports.push(path.resolve(path.dirname(file), match[1]));
  }
  return imports;
}

function collectReachableCss(entryFiles) {
  const seen = new Set();
  const queue = [...entryFiles];
  while (queue.length) {
    const file = path.normalize(queue.shift());
    if (seen.has(file)) continue;
    if (!fs.existsSync(file)) {
      throw new Error(`CSS ownership audit could not resolve ${file}`);
    }
    seen.add(file);
    for (const imported of cssImportsFromCss(file)) queue.push(imported);
  }
  return [...seen];
}

function normalizeSelector(selector) {
  return selector.replace(/\s+/gu, " ").trim();
}

function extractSelectors(source) {
  const stripped = source.replace(/\/\*[\s\S]*?\*\//gu, "");
  const selectors = [];
  const blockStart = /([^{}]+)\{/gu;
  for (const match of stripped.matchAll(blockStart)) {
    const head = match[1].trim();
    if (!head || head.startsWith("@")) continue;
    for (const part of head.split(",")) {
      const selector = normalizeSelector(part);
      if (!selector || /^(?:from|to|\d+(?:\.\d+)?%)$/u.test(selector)) continue;
      selectors.push(selector);
    }
  }
  return selectors;
}

function hasSpecificityMultiplication(source) {
  const stripped = source.replace(/\/\*[\s\S]*?\*\//gu, "");
  const findings = [];
  const pattern = /(\.[A-Za-z_][\w-]*)\1+/gu;
  for (const match of stripped.matchAll(pattern)) findings.push(match[0]);
  return [...new Set(findings)];
}

function importantViolations(file, source) {
  const lines = source.split(/\r?\n/u);
  const findings = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].includes("!important") || lines[i].trim().startsWith("/*")) continue;
    if (!LEGACY_V4_OWNER.test(file)) {
      findings.push({ line: i + 1, text: lines[i].trim(), reason: "!important outside LegacyBoundaryV4" });
      continue;
    }
    const context = lines.slice(Math.max(0, i - 8), i + 1).join("\n");
    if (!/legacy:/iu.test(context)) {
      findings.push({ line: i + 1, text: lines[i].trim(), reason: "legacy override missing legacy: comment" });
    }
  }
  return findings;
}

export function auditUiOwnership() {
  const managerEntries = cssImportsFromTsx(managerComponent);
  const files = collectReachableCss([...managerEntries, readerEntry]).sort();
  let reachableImportantCount = 0;
  const v4SpecificityMultiplication = [];
  const v4UndocumentedImportant = [];
  const selectorOwners = new Map();

  for (const file of files) {
    const source = read(file);
    reachableImportantCount += (source.match(/!important\b/gu) || []).length;

    if (FINAL_V4_OWNER.test(file)) {
      for (const selector of hasSpecificityMultiplication(source)) {
        v4SpecificityMultiplication.push({ file: path.relative(workspaceRoot, file), selector });
      }
      for (const finding of importantViolations(file, source)) {
        v4UndocumentedImportant.push({ file: path.relative(workspaceRoot, file), ...finding });
      }
    }

    if (/reader(?:Ui|Os)/u.test(path.basename(file))) {
      for (const selector of extractSelectors(source)) {
        if (!selectorOwners.has(selector)) selectorOwners.set(selector, new Set());
        selectorOwners.get(selector).add(path.relative(workspaceRoot, file));
      }
    }
  }

  const duplicateSelectors = [...selectorOwners.entries()]
    .filter(([, owners]) => owners.size > 2)
    .map(([selector, owners]) => ({ selector, owners: [...owners].sort() }))
    .sort((a, b) => b.owners.length - a.owners.length || a.selector.localeCompare(b.selector));

  return {
    files: files.map((file) => path.relative(workspaceRoot, file)),
    reachableImportantCount,
    v4SpecificityMultiplication,
    v4UndocumentedImportant,
    duplicateSelectors,
  };
}

function isCli() {
  return process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
}

if (isCli()) {
  const result = auditUiOwnership();
  console.log(JSON.stringify(result, null, 2));
  const violates =
    result.reachableImportantCount > 300 ||
    result.v4SpecificityMultiplication.length > 0 ||
    result.v4UndocumentedImportant.length > 0 ||
    result.duplicateSelectors.length > 0;
  if (violates) process.exitCode = 1;
}
