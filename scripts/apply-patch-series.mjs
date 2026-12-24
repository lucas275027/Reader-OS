import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { spawnSync } from "node:child_process";

const DEFAULT_GIT_NAME = "Lucas Reader OS";
const DEFAULT_GIT_EMAIL = "reader-os@local.invalid";

function git(repositoryRoot, args) {
  const result = spawnSync("git", ["-C", repositoryRoot, ...args], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    throw new Error(detail || `git ${args.join(" ")} failed`);
  }
  return (result.stdout || "").trim();
}

function patchHunkLocations(patchPath) {
  const source = readFileSync(patchPath, "utf8");
  const lines = source.split(/\r?\n/);
  const locations = [];
  let filePath = "";

  for (const line of lines) {
    if (line.startsWith("+++ b/")) {
      filePath = line.slice(6).trim();
      continue;
    }
    if (line === "+++ /dev/null") {
      filePath = "";
      continue;
    }
    const hunk = line.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+\d+(?:,\d+)?\s+@@/);
    if (filePath && hunk) {
      locations.push({ filePath, lineNumber: Number(hunk[1]) });
    }
  }

  return locations;
}

function patchFailureDiagnostic(repositoryRoot, patchPath, message) {
  let locations = [];
  try {
    locations = patchHunkLocations(patchPath);
  } catch {
    locations = [];
  }

  if (locations.length === 0) {
    const match = message.match(/patch failed:\s+(.+?):(\d+)/);
    if (match) {
      locations.push({ filePath: match[1], lineNumber: Number(match[2]) });
    }
  }
  if (locations.length === 0) return "";

  const cache = new Map();
  const diagnostics = [];

  for (const { filePath, lineNumber } of locations) {
    if (!Number.isFinite(lineNumber) || lineNumber < 1) continue;
    try {
      let current = cache.get(filePath);
      if (!current) {
        const blob = git(repositoryRoot, ["rev-parse", `HEAD:${filePath}`]);
        const source = git(repositoryRoot, ["show", `HEAD:${filePath}`]);
        current = { blob, lines: source.split(/\r?\n/) };
        cache.set(filePath, current);
      }
      const start = Math.max(1, lineNumber - 5);
      const end = Math.min(current.lines.length, lineNumber + 12);
      const context = current.lines
        .slice(start - 1, end)
        .map((line, index) => `${start + index}: ${line}`)
        .join("\n");
      diagnostics.push(
        `Diagnostic: ${filePath}:${lineNumber} current blob ${current.blob}\n${context}`,
      );
    } catch {
      // A new-file hunk or missing path cannot provide HEAD context.
    }
  }

  return diagnostics.length ? `\n${diagnostics.join("\n---\n")}` : "";
}

export function patchCommitMessage(patchPath) {
  const source = readFileSync(patchPath, "utf8");
  const lines = source.split(/\r?\n/);
  const subjectIndex = lines.findIndex((line) => /^Subject:\s*/i.test(line));
  if (subjectIndex >= 0) {
    const subjectLines = [lines[subjectIndex].replace(/^Subject:\s*/i, "")];
    for (let index = subjectIndex + 1; index < lines.length; index += 1) {
      if (!/^\s+\S/.test(lines[index])) break;
      subjectLines.push(lines[index].trim());
    }
    const subject = subjectLines
      .join(" ")
      .replace(/^\[PATCH[^\]]*\]\s*/i, "")
      .trim();
    if (subject) return subject;
  }
  return `reader-os: apply ${basename(patchPath)}`;
}

export function applyPatchSeries(
  repositoryRoot,
  patches,
  {
    gitName = DEFAULT_GIT_NAME,
    gitEmail = DEFAULT_GIT_EMAIL,
  } = {},
) {
  for (const patchPath of patches) {
    const patchName = basename(patchPath);
    try {
      git(repositoryRoot, ["apply", "--index", "--3way", patchPath]);
      git(repositoryRoot, [
        "-c",
        `user.name=${gitName}`,
        "-c",
        `user.email=${gitEmail}`,
        "-c",
        "commit.gpgSign=false",
        "commit",
        "--no-verify",
        "-m",
        patchCommitMessage(patchPath),
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `${patchName}: ${message}${patchFailureDiagnostic(repositoryRoot, patchPath, message)}`,
      );
    }
  }
}
