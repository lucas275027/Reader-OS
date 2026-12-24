import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { applyPatchSeries } from "./apply-patch-series.mjs";
import {
  applyReaderV4ComponentMigrations,
  restoreReaderV4ComponentMigrationOwners,
  snapshotReaderV4ComponentMigrationOwners,
} from "./apply-reader-v4-component-migrations.mjs";
import {
  applyReaderV4ConvergenceAssets,
  restoreReaderV4ConvergenceOwners,
  snapshotReaderV4ConvergenceOwners,
} from "./apply-reader-v4-convergence-assets.mjs";
import {
  applyReaderV4FoundationAssets,
  restoreReaderV4FoundationOwners,
  snapshotReaderV4FoundationOwners,
} from "./apply-reader-v4-foundation-assets.mjs";
import { assertAppliedPatchSeries } from "./verify-applied-patch-series.mjs";
import { materializeKoodoReaderV4Patches } from "./materialize-koodo-reader-v4-patches.mjs";
import {
  normalizeGitSha,
  verifyAllUpstreams,
  verifyRepositoryPin,
} from "./verify-upstream-pins.mjs";

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = resolve(dirname(scriptPath), "..");
const readerCenterBrowserslist = [
  ">0.2%",
  "not dead",
  "not op_mini all",
].join(", ");

function run(command, args, options = {}) {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    env: process.env,
    stdio: "inherit",
    windowsHide: true,
    ...options,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} exited with status ${String(result.status)}`,
    );
  }
}

function runNpm(args, options = {}) {
  const npmEntryPoint = process.env.npm_execpath;
  if (npmEntryPoint && existsSync(npmEntryPoint)) {
    run(process.execPath, [npmEntryPoint, ...args], options);
    return;
  }
  run("npm", args, {
    ...options,
    shell: process.platform === "win32",
  });
}

function gitOutput(repositoryRoot, args) {
  const result = spawnSync("git", ["-C", repositoryRoot, ...args], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.status !== 0) {
    throw new Error(
      (result.stderr || result.stdout || `git ${args.join(" ")} failed`).trim(),
    );
  }
  return result.stdout.trim();
}

function orderedPatches(directory) {
  if (!existsSync(directory)) {
    throw new Error(`Patch directory is missing: ${directory}`);
  }
  const patches = readdirSync(directory)
    .filter((name) => /^\d{4}-.+\.patch$/.test(name))
    .sort()
    .map((name) => join(directory, name));
  if (patches.length === 0) {
    throw new Error(`No ordered patches found in ${directory}`);
  }
  return patches;
}

function assertClean(repositoryRoot) {
  const status = gitOutput(repositoryRoot, ["status", "--porcelain"]);
  if (status) {
    throw new Error(
      `Refusing to build from a dirty upstream repository: ${repositoryRoot}`,
    );
  }
}

function ensurePatchSeries(name, entry) {
  const repositoryRoot = resolve(projectRoot, entry.path);
  const expectedBase = normalizeGitSha(entry.sha);
  const patchDirectory = resolve(projectRoot, "patches", name);
  const patches =
    name === "koodo-reader"
      ? materializeKoodoReaderV4Patches({ includeFixes: true })
      : orderedPatches(patchDirectory);
  const currentHead = verifyRepositoryPin(repositoryRoot, expectedBase);
  assertClean(repositoryRoot);

  if (currentHead !== expectedBase) {
    assertAppliedPatchSeries(repositoryRoot, expectedBase, patches);
    console.log(
      `${name}: verified ${patches.length} applied Reader Center patch(es) at ${currentHead.slice(0, 8)}`,
    );
    return;
  }

  console.log(`${name}: applying ${patches.length} Reader Center patch(es)`);
  applyPatchSeries(repositoryRoot, patches);
  verifyRepositoryPin(repositoryRoot, expectedBase);
  assertClean(repositoryRoot);
}

function main() {
  const lock = JSON.parse(
    readFileSync(resolve(projectRoot, "upstream-lock.json"), "utf8"),
  );

  verifyAllUpstreams(projectRoot);
  ensurePatchSeries("koodo-reader", lock.koodoReader);
  ensurePatchSeries("kookit", lock.kookit);

  const koodoRoot = resolve(projectRoot, lock.koodoReader.path);
  const kookitRoot = resolve(projectRoot, lock.kookit.path);
  const buildEnvironment = {
    ...process.env,
    NODE_OPTIONS:
      process.env.READER_CENTER_NODE_OPTIONS ?? "--max-old-space-size=2048",
  };

  const foundationSnapshot = snapshotReaderV4FoundationOwners(koodoRoot);
  const foundationChanged = applyReaderV4FoundationAssets(koodoRoot);
  console.log(
    `Reader V4.1 foundation assets: ${foundationChanged.length} semantic owner(s) staged for compilation.`,
  );

  try {
    const convergenceSnapshot = snapshotReaderV4ConvergenceOwners(koodoRoot);
    const convergenceChanged = applyReaderV4ConvergenceAssets(koodoRoot);
    console.log(
      `Reader V4.1 semantic convergence: ${convergenceChanged.length} owner(s) staged for compilation.`,
    );

    try {
      const componentSnapshot = snapshotReaderV4ComponentMigrationOwners(koodoRoot);
      const componentChanged = applyReaderV4ComponentMigrations(koodoRoot);
      console.log(
        `Reader V4.1 component migrations: ${componentChanged.length} owner(s) staged for compilation.`,
      );

      try {
        run(process.execPath, [
          resolve(projectRoot, "scripts", "audit-ui-ownership.mjs"),
        ]);
        run(process.execPath, [resolve(projectRoot, "scripts", "build-kookit-desktop.mjs")], {
          cwd: kookitRoot,
          env: buildEnvironment,
        });
        runNpm(["run", "build"], {
          cwd: koodoRoot,
          env: {
            ...buildEnvironment,
            REACT_APP_PRODUCT_VARIANT: "reader-center",
            BROWSERSLIST: readerCenterBrowserslist,
            CI: "false",
          },
        });
        run(process.execPath, [
          resolve(projectRoot, "scripts", "audit-reader-runtime.mjs"),
        ]);
      } finally {
        restoreReaderV4ComponentMigrationOwners(koodoRoot, componentSnapshot);
      }
    } finally {
      restoreReaderV4ConvergenceOwners(koodoRoot, convergenceSnapshot);
    }
  } finally {
    restoreReaderV4FoundationOwners(koodoRoot, foundationSnapshot);
    assertClean(koodoRoot);
  }

  console.log("\nReader Center runtime build completed.");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
