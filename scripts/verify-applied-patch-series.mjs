import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { spawnSync } from "node:child_process";

import { applyPatchSeries } from "./apply-patch-series.mjs";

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

export function assertAppliedPatchSeries(repositoryRoot, base, patches) {
  const commits = gitOutput(repositoryRoot, [
    "rev-list",
    "--reverse",
    `${base}..HEAD`,
  ])
    .split(/\r?\n/)
    .filter(Boolean);

  if (commits.length !== patches.length) {
    throw new Error(
      `Expected ${patches.length} Reader Center commits after ${base.slice(0, 8)}, found ${commits.length}`,
    );
  }

  const tempRoot = mkdtempSync(join(tmpdir(), "reader-center-patch-verify-"));
  const replayRoot = join(tempRoot, "replay");
  let worktreeAdded = false;

  try {
    gitOutput(repositoryRoot, ["worktree", "add", "--detach", replayRoot, base]);
    worktreeAdded = true;
    applyPatchSeries(replayRoot, patches);

    const replayCommits = gitOutput(replayRoot, [
      "rev-list",
      "--reverse",
      `${base}..HEAD`,
    ])
      .split(/\r?\n/)
      .filter(Boolean);

    if (replayCommits.length !== patches.length) {
      throw new Error(
        `Patch replay produced ${replayCommits.length} commit(s); expected ${patches.length}`,
      );
    }

    for (let index = 0; index < commits.length; index += 1) {
      const appliedTree = gitOutput(repositoryRoot, [
        "rev-parse",
        `${commits[index]}^{tree}`,
      ]);
      const replayTree = gitOutput(replayRoot, [
        "rev-parse",
        `${replayCommits[index]}^{tree}`,
      ]);
      if (appliedTree !== replayTree) {
        throw new Error(
          `Patch-series tree mismatch at ${basename(patches[index])}: applied=${appliedTree.slice(0, 12)} replay=${replayTree.slice(0, 12)}`,
        );
      }
    }
  } finally {
    if (worktreeAdded) {
      try {
        gitOutput(repositoryRoot, ["worktree", "remove", "--force", replayRoot]);
      } catch {
        // Best-effort cleanup below handles a partially removed worktree.
      }
    }
    rmSync(tempRoot, { recursive: true, force: true });
    try {
      gitOutput(repositoryRoot, ["worktree", "prune"]);
    } catch {
      // Cleanup must not mask the verification result.
    }
  }
}
