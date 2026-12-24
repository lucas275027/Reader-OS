import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { applyPatchSeries } from "./apply-patch-series.mjs";
import { materializeKoodoReaderV4Patches } from "./materialize-koodo-reader-v4-patches.mjs";

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = resolve(dirname(scriptPath), "..");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    encoding: "utf8",
    windowsHide: true,
    ...options,
  });
  if (result.status !== 0) {
    const message = (result.stderr || result.stdout || "").trim();
    throw new Error(message || `${command} ${args.join(" ")} failed`);
  }
  return (result.stdout || "").trim();
}

function orderedPatches(name) {
  if (name === "koodo-reader") return materializeKoodoReaderV4Patches({ includeFixes: true });
  const directory = resolve(projectRoot, "patches", name);
  return readdirSync(directory)
    .filter((entry) => /^\d{4}-.+\.patch$/.test(entry))
    .sort()
    .map((entry) => resolve(directory, entry));
}

function repositoryOverride(name, fallback) {
  if (name === "koodo-reader") {
    return process.env.READER_CENTER_KOODO_REPOSITORY || fallback;
  }
  if (name === "kookit") {
    return process.env.READER_CENTER_KOOKIT_REPOSITORY || fallback;
  }
  return fallback;
}

function ensureRepository(name, entry) {
  const target = resolve(projectRoot, entry.path);
  const gitDir = resolve(target, ".git");
  const repository = repositoryOverride(name, entry.repository);

  let clonedNow = false;
  if (!existsSync(gitDir)) {
    if (existsSync(target)) {
      throw new Error(
        `${entry.path} exists but is not a Git repository. Remove it before bootstrapping.`
      );
    }
    console.log(`Cloning ${name} from ${repository}`);
    run("git", ["clone", repository, target]);
    clonedNow = true;
  }

  const status = run("git", ["-C", target, "status", "--porcelain"]);
  if (status) {
    throw new Error(`Refusing to bootstrap dirty repository: ${entry.path}`);
  }

  const base = entry.sha.toLowerCase();
  const patches = orderedPatches(name);

  if (clonedNow) {
    run("git", ["-C", target, "checkout", "--detach", base]);
  }

  const head = run("git", ["-C", target, "rev-parse", "HEAD"]).toLowerCase();

  if (head !== base) {
    const mergeBase = run("git", ["-C", target, "merge-base", base, head]).toLowerCase();
    if (mergeBase !== base) {
      throw new Error(
        `${entry.path} is not based on pinned SHA ${base}. Refusing to reset existing work.`
      );
    }
    const commitCount = Number(
      run("git", ["-C", target, "rev-list", "--count", `${base}..HEAD`])
    );
    if (commitCount === patches.length) {
      console.log(`${name}: patch series already present (${patches.length} commits).`);
      return;
    }
    throw new Error(
      `${entry.path} has ${commitCount} commit(s) after the pinned base; expected ${patches.length}.`
    );
  }

  run("git", ["-C", target, "checkout", "--detach", base]);
  if (patches.length > 0) {
    console.log(`${name}: applying ${patches.length} Reader OS patch(es).`);
    applyPatchSeries(target, patches);
  }
  const finalStatus = run("git", ["-C", target, "status", "--porcelain"]);
  if (finalStatus) {
    throw new Error(`${entry.path} is dirty after applying patches.`);
  }
  console.log(`${name}: ready at ${run("git", ["-C", target, "rev-parse", "--short", "HEAD"])}.`);
}

function main() {
  const lock = JSON.parse(
    readFileSync(resolve(projectRoot, "upstream-lock.json"), "utf8")
  );
  ensureRepository("koodo-reader", lock.koodoReader);
  ensureRepository("kookit", lock.kookit);
  console.log("Lucas Reader OS upstream source is ready.");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
