import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = resolve(dirname(scriptPath), "..");

export function normalizeGitSha(value) {
  const sha = String(value).trim().toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(sha)) {
    throw new Error(`Invalid full Git SHA: ${String(value).trim()}`);
  }
  return sha;
}

function runGit(repositoryRoot, args, acceptedStatuses = [0]) {
  const result = spawnSync("git", ["-C", repositoryRoot, ...args], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (!acceptedStatuses.includes(result.status ?? -1)) {
    const detail = (result.stderr || result.stdout || "unknown Git error").trim();
    throw new Error(`Git ${args.join(" ")} failed in ${repositoryRoot}: ${detail}`);
  }
  return result;
}

export function verifyRepositoryPin(root, expectedBaseSha) {
  const repositoryRoot = resolve(root);
  const expectedBase = normalizeGitSha(expectedBaseSha);
  const objectCheck = runGit(
    repositoryRoot,
    ["cat-file", "-e", `${expectedBase}^{commit}`],
    [0, 1, 128],
  );
  if (objectCheck.status !== 0) {
    throw new Error(
      `Repository ${repositoryRoot} does not contain expected base ${expectedBase.slice(0, 7)}`,
    );
  }

  const actualHead = normalizeGitSha(
    runGit(repositoryRoot, ["rev-parse", "HEAD"]).stdout,
  );
  const ancestry = runGit(
    repositoryRoot,
    ["merge-base", "--is-ancestor", expectedBase, actualHead],
    [0, 1],
  );
  if (ancestry.status !== 0) {
    throw new Error(
      `Repository ${repositoryRoot} HEAD ${actualHead.slice(0, 7)} is not based on expected base ${expectedBase.slice(0, 7)}`,
    );
  }
  return actualHead;
}

export function verifyAllUpstreams(root = projectRoot) {
  const lockPath = resolve(root, "upstream-lock.json");
  const lock = JSON.parse(readFileSync(lockPath, "utf8"));
  return Object.entries(lock).map(([name, entry]) => {
    const head = verifyRepositoryPin(resolve(root, entry.path), entry.sha);
    return {
      name,
      base: normalizeGitSha(entry.sha),
      head,
    };
  });
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  try {
    for (const result of verifyAllUpstreams()) {
      console.log(
        `${result.name}: base=${result.base} head=${result.head}`,
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
