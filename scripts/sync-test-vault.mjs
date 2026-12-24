import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import process from "node:process";

function readOption(names, fallback) {
  const optionNames = Array.isArray(names) ? names : [names];
  const index = process.argv.findIndex((value) => optionNames.includes(value));
  return resolve(index >= 0 ? process.argv[index + 1] : fallback);
}

const projectRoot = readOption("--project-root", process.cwd());
const readerRuntimeBuild = readOption(
  ["--reader-runtime-build", "--koodo-build"],
  join(projectRoot, "vendor", "koodo-reader", "build"),
);
const vault = readOption("--vault", join(projectRoot, "test-vault"));

const indexHtml = resolve(readerRuntimeBuild, "index.html");
if (!existsSync(indexHtml)) {
  console.error(`Reader runtime build index.html not found: ${indexHtml}`);
  process.exitCode = 1;
} else {
  const requiredFiles = [
    join(readerRuntimeBuild, "lib", "pdfjs", "pdf.worker.mjs"),
    join(
      projectRoot,
      "vendor",
      "koodo-reader",
      "src",
      "assets",
      "lib",
      "kookit.min.js",
    ),
    join(projectRoot, "main.js"),
    join(projectRoot, "manifest.json"),
    join(projectRoot, "styles.css"),
  ];
  const jsDir = join(readerRuntimeBuild, "static", "js");
  const mainBundle = existsSync(jsDir)
    ? readdirSync(jsDir).find((name) => /^main\..+\.js$/.test(name))
    : undefined;
  if (!mainBundle) {
    requiredFiles.push(join(jsDir, "main.<hash>.js"));
  }
  const missing = requiredFiles.filter((path) => !existsSync(path));
  if (missing.length > 0) {
    console.error(`Required Reader Center artifact missing: ${missing.join(", ")}`);
    process.exitCode = 1;
  } else {
    const pluginsDir = join(vault, ".obsidian", "plugins");
    const pluginDir = join(pluginsDir, "reader-center");
    const stagingDir = join(pluginsDir, `.reader-center-staging-${process.pid}`);
    const backupDir = join(pluginsDir, `.reader-center-backup-${process.pid}`);
    rmSync(stagingDir, { force: true, recursive: true });
    rmSync(backupDir, { force: true, recursive: true });
    mkdirSync(stagingDir, { recursive: true });

    const nestedDuplicateBuild = resolve(readerRuntimeBuild, "koodo-build");
    cpSync(readerRuntimeBuild, join(stagingDir, "koodo-build"), {
      recursive: true,
      filter(source) {
        const resolvedSource = resolve(source);
        return (
          resolvedSource !== nestedDuplicateBuild &&
          !resolvedSource.startsWith(`${nestedDuplicateBuild}${sep}`)
        );
      },
    });
    for (const name of ["main.js", "manifest.json", "styles.css"]) {
      copyFileSync(join(projectRoot, name), join(stagingDir, name));
    }
    const existingPluginData = join(pluginDir, "data.json");
    if (existsSync(existingPluginData)) {
      copyFileSync(existingPluginData, join(stagingDir, "data.json"));
    }
    const existingTtsCache = join(pluginDir, "tts-cache");
    if (existsSync(existingTtsCache)) {
      cpSync(existingTtsCache, join(stagingDir, "tts-cache"), {
        recursive: true,
      });
    }

    const fixtureBooks = [
      ["真需求 (梁宁).epub", "01-basic-cn.epub"],
      ["麦肯锡结构化战略思维 - 周国元.pdf", "04-text.pdf"],
    ];
    for (const [sourceName, targetName] of fixtureBooks) {
      const source = join(projectRoot, sourceName);
      if (!existsSync(source)) continue;
      mkdirSync(join(vault, "fixtures", "books"), { recursive: true });
      copyFileSync(source, join(vault, "fixtures", "books", targetName));
    }

    mkdirSync(join(vault, ".obsidian"), { recursive: true });
    const appConfig = join(vault, ".obsidian", "app.json");
    if (!existsSync(appConfig)) {
      writeFileSync(appConfig, "{}\n");
    }
    const communityPlugins = join(
      vault,
      ".obsidian",
      "community-plugins.json",
    );
    const enabled = existsSync(communityPlugins)
      ? JSON.parse(readFileSync(communityPlugins, "utf8"))
      : [];
    if (!enabled.includes("reader-center")) {
      enabled.push("reader-center");
    }
    writeFileSync(communityPlugins, `${JSON.stringify(enabled, null, 2)}\n`);

    mkdirSync(dirname(pluginDir), { recursive: true });
    let backedUp = false;
    try {
      if (existsSync(pluginDir)) {
        renameSync(pluginDir, backupDir);
        backedUp = true;
      }
      renameSync(stagingDir, pluginDir);
      rmSync(backupDir, { force: true, recursive: true });
    } catch (error) {
      rmSync(pluginDir, { force: true, recursive: true });
      if (backedUp && existsSync(backupDir)) {
        renameSync(backupDir, pluginDir);
      }
      throw error;
    } finally {
      rmSync(stagingDir, { force: true, recursive: true });
    }

    console.log(`SYNC_COMPLETE=${pluginDir}`);
  }
}
