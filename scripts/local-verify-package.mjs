import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
const defaultWorkspaceRoot = resolve(dirname(scriptPath), "..");

function executable(name, platform = process.platform) {
  return platform === "win32" && ["npm", "npx"].includes(name) ? `${name}.cmd` : name;
}

export function buildArtifactName(commit) {
  if (typeof commit !== "string" || commit.trim().length < 12) {
    throw new Error("A Git commit with at least 12 characters is required for the artifact name.");
  }
  return `Lucas-Reader-OS-dev-${commit.trim().slice(0, 12)}.zip`;
}

export function listNodeContractTests(workspaceRoot = defaultWorkspaceRoot) {
  const testsRoot = join(workspaceRoot, "tests");
  return readdirSync(testsRoot)
    .filter((name) => name.endsWith(".node.test.mjs"))
    .sort()
    .map((name) => join(testsRoot, name));
}

export function createVerificationPlan({
  platform = process.platform,
  workspaceRoot = defaultWorkspaceRoot,
  nodeContractTests = listNodeContractTests(workspaceRoot),
} = {}) {
  const npm = executable("npm", platform);
  const npx = executable("npx", platform);
  const koodoRoot = join(workspaceRoot, "vendor", "koodo-reader");

  return [
    { label: "Install host dependencies", command: npm, args: ["ci"], cwd: workspaceRoot },
    {
      label: "Patch-series replay regression",
      command: process.execPath,
      args: ["--test", join(workspaceRoot, "tests", "patch-series-replay.node.test.mjs")],
      cwd: workspaceRoot,
    },
    {
      label: "Reconstruct pinned upstreams and apply Reader OS patches",
      command: npm,
      args: ["run", "bootstrap:upstreams"],
      cwd: workspaceRoot,
    },
    {
      label: "Install Koodo Reader dependencies",
      command: npx,
      args: [
        "--yes",
        "yarn@1.22.22",
        "--cwd",
        "vendor/koodo-reader",
        "install",
        "--frozen-lockfile",
        "--ignore-scripts",
      ],
      cwd: workspaceRoot,
    },
    {
      label: "Install Kookit dependencies",
      command: npx,
      args: [
        "--yes",
        "yarn@1.22.22",
        "--cwd",
        "vendor/kookit",
        "install",
        "--frozen-lockfile",
        "--ignore-scripts",
      ],
      cwd: workspaceRoot,
    },
    { label: "Host TypeScript check", command: npm, args: ["run", "typecheck"], cwd: workspaceRoot },
    { label: "Host Vitest suite", command: npm, args: ["test", "--", "--run"], cwd: workspaceRoot },
    {
      label: "Reader OS Node contract suite",
      command: process.execPath,
      args: ["--test", ...nodeContractTests],
      cwd: workspaceRoot,
    },
    {
      label: "Verify Reader OS accepted baseline record",
      command: npm,
      args: ["run", "verify:baseline"],
      cwd: workspaceRoot,
    },
    {
      label: "Audit Reader OS V4 UI ownership",
      command: npm,
      args: ["run", "audit:ui"],
      cwd: workspaceRoot,
    },
    {
      label: "Koodo Reader TypeScript check",
      command: npm,
      args: ["exec", "--", "tsc", "--noEmit"],
      cwd: koodoRoot,
    },
    {
      label: "Koodo Reader Jest suite",
      command: npm,
      args: ["test", "--", "--watchAll=false", "--runInBand"],
      cwd: koodoRoot,
    },
    {
      label: "Build Reader runtime",
      command: npm,
      args: ["run", "build:reader-runtime"],
      cwd: workspaceRoot,
    },
    {
      label: "Build Obsidian host plugin",
      command: npm,
      args: ["run", "build"],
      cwd: workspaceRoot,
    },
    {
      label: "Audit Reader runtime",
      command: npm,
      args: ["run", "audit:runtime"],
      cwd: workspaceRoot,
    },
  ];
}

export function stageInstallablePlugin({
  workspaceRoot = defaultWorkspaceRoot,
  distRoot = join(workspaceRoot, "dist"),
  buildInfo,
} = {}) {
  if (typeof buildInfo !== "string" || !buildInfo.length) {
    throw new Error("BUILD-INFO content is required.");
  }

  const requiredFiles = ["main.js", "manifest.json", "styles.css"];
  const runtimeBuild = join(workspaceRoot, "vendor", "koodo-reader", "build");
  for (const file of requiredFiles) {
    if (!existsSync(join(workspaceRoot, file))) throw new Error(`Missing build output: ${file}`);
  }
  if (!existsSync(runtimeBuild)) throw new Error("Missing Reader runtime build: vendor/koodo-reader/build");

  rmSync(distRoot, { recursive: true, force: true });
  const packageRoot = join(distRoot, "reader-center");
  mkdirSync(packageRoot, { recursive: true });

  for (const file of requiredFiles) cpSync(join(workspaceRoot, file), join(packageRoot, file));
  cpSync(runtimeBuild, join(packageRoot, "koodo-build"), { recursive: true });
  writeFileSync(join(packageRoot, "BUILD-INFO.txt"), buildInfo, "utf8");
  return packageRoot;
}

function run(command, args, { cwd = defaultWorkspaceRoot, env = process.env, capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    windowsHide: true,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    maxBuffer: 128 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    const details = [result.error?.message, result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    throw new Error(details || `${command} ${args.join(" ")} failed with exit code ${result.status}.`);
  }
  return capture ? (result.stdout || "").trim() : "";
}

function runVerificationPlan(plan) {
  for (const [index, step] of plan.entries()) {
    console.log(`\n[${index + 1}/${plan.length}] ${step.label}`);
    run(step.command, step.args, {
      cwd: step.cwd,
      env: {
        ...process.env,
        CI: "true",
        NODE_OPTIONS: "--max-old-space-size=4096",
        READER_CENTER_NODE_OPTIONS: "--max-old-space-size=4096",
      },
    });
  }
}

function gitMetadata(workspaceRoot) {
  const repositoryRoot = resolve(workspaceRoot, "..");
  const commit = run("git", ["rev-parse", "HEAD"], { cwd: repositoryRoot, capture: true });
  const branch = run("git", ["branch", "--show-current"], { cwd: repositoryRoot, capture: true }) || "detached";
  return { repositoryRoot, commit, branch };
}

function archivePackage({ packageRoot, zipPath, platform = process.platform }) {
  mkdirSync(dirname(zipPath), { recursive: true });
  rmSync(zipPath, { force: true });

  if (platform === "win32") {
    const env = {
      ...process.env,
      READER_PACKAGE_SOURCE: packageRoot,
      READER_PACKAGE_ZIP: zipPath,
    };
    run(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Compress-Archive -LiteralPath $env:READER_PACKAGE_SOURCE -DestinationPath $env:READER_PACKAGE_ZIP -CompressionLevel Optimal -Force",
      ],
      { cwd: dirname(packageRoot), env }
    );
    return;
  }

  run("zip", ["-qr", basename(zipPath), basename(packageRoot)], { cwd: dirname(packageRoot) });
}

function writeChecksum(zipPath) {
  const digest = createHash("sha256").update(readFileSync(zipPath)).digest("hex");
  const checksumPath = `${zipPath}.sha256`;
  writeFileSync(checksumPath, `${digest}  ${basename(zipPath)}\n`, "utf8");
  return { digest, checksumPath };
}

function assertSupportedNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (!Number.isInteger(major) || major < 22) {
    throw new Error(`Node.js 22 or newer is required. Current version: ${process.version}`);
  }
}

function main() {
  assertSupportedNode();
  const workspaceRoot = defaultWorkspaceRoot;
  const nodeContractTests = listNodeContractTests(workspaceRoot);
  if (nodeContractTests.length === 0) throw new Error("No Reader OS Node contract tests were found.");

  console.log("Lucas Reader OS local verify/package");
  console.log(`Workspace: ${workspaceRoot}`);
  console.log("Cloud Playwright screenshot capture is intentionally skipped; code-level visual contracts still run.");

  runVerificationPlan(createVerificationPlan({ workspaceRoot, nodeContractTests }));

  const { commit, branch } = gitMetadata(workspaceRoot);
  const buildDate = new Date().toISOString();
  const buildInfo = `Lucas Reader OS local development test build\nGit ref: ${branch}\nGit commit: ${commit}\nBuilt by: local workstation\nNode: ${process.version}\nBuild date (UTC): ${buildDate}\nVerification: local typecheck, unit/contract tests, UI/runtime audits and production builds passed before packaging.\nVisual screenshot capture: not run by the local package command.\n\nThis package intentionally excludes data.json, Books, annotations, TTS cache,\nand all user data so it can be used for overwrite-style plugin testing.\n`;

  const distRoot = join(workspaceRoot, "dist");
  const packageRoot = stageInstallablePlugin({ workspaceRoot, distRoot, buildInfo });
  const zipPath = join(distRoot, buildArtifactName(commit));
  archivePackage({ packageRoot, zipPath });
  const { digest, checksumPath } = writeChecksum(zipPath);

  console.log("\nLOCAL PACKAGE READY");
  console.log(`ZIP: ${zipPath}`);
  console.log(`SHA256: ${digest}`);
  console.log(`Checksum file: ${checksumPath}`);
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  try {
    main();
  } catch (error) {
    console.error(`\nLOCAL PACKAGE FAILED\n${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
