import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ACTIVE_SURFACE_RULES = [
  {
    file: "manifest.json",
    patterns: [/Koodo Reader/gi, /Koodo-first/gi],
  },
  {
    file: "vendor/koodo-reader/public/index.html",
    patterns: [/Koodo Reader/g],
  },
  {
    file: "vendor/koodo-reader/src/components/emptyCover/index.tsx",
    patterns: [/Koodo Reader/g],
  },
  {
    file: "vendor/koodo-reader/src/components/dialogs/settingDialog/component.tsx",
    patterns: [
      /AccountSetting/g,
      /SyncSetting/g,
      /PluginSetting/g,
      /AISetting/g,
    ],
  },
  {
    file: "vendor/koodo-reader/src/router/index.tsx",
    patterns: [/loginPage/g, /accountPage/g, /\/login/g, /\/account/g],
  },
  {
    file: "vendor/koodo-reader/src/containers/header/component.tsx",
    patterns: [
      /handleSettingMode\(["']account["']\)/g,
      /Upgrade to Pro/g,
      /<SupportDialog\b/g,
      /<UpdateInfo\b/g,
    ],
  },
  {
    file: "vendor/koodo-reader/src/components/dialogs/convertDialog/component.tsx",
    patterns: [/official-ai-ocr/g, /external-engine/g],
  },
  {
    file: "vendor/koodo-reader/src/containers/viewer/component.tsx",
    patterns: [/Koodo Reader/g, /<AIButton\b/g],
  },
  {
    file: "vendor/koodo-reader/src/pages/reader/component.tsx",
    patterns: [/official-ai-ocr/g, /<SupportDialog\b/g],
  },
  {
    file: "src/views/ReaderCenterView.ts",
    patterns: [/Koodo Reader/g],
  },
  {
    file: "src/views/ReaderViewHost.ts",
    patterns: [/Koodo Reader/g],
  },
];

const ACTIVE_SURFACE_REQUIREMENTS = [
  { file: "vendor/koodo-reader/src/pages/reader/component.tsx", text: "<ReaderChrome" },
  { file: "vendor/koodo-reader/src/containers/panels/operationPanel/component.tsx", text: "<FullscreenControl" },
  { file: "vendor/koodo-reader/src/containers/panels/operationPanel/component.tsx", text: "<BookmarkControl" },
  {
    file: "vendor/koodo-reader/src/constants/readerCenterProduct.ts",
    text: 'name: "Lucas Reader OS"',
  },
  {
    file: "vendor/koodo-reader/src/components/popups/popupOption/component.tsx",
    text: 'case "ask-ai":',
  },
  {
    file: "vendor/koodo-reader/src/reader-ui/reader/ReaderChrome.tsx",
    pattern: /id:\s*['"]ai['"]\s*,\s*label:\s*['"]AI 问书['"]/,
    description: "AI reading command",
  },
  {
    file: "vendor/koodo-reader/src/pages/reader/component.tsx",
    text: 'return "AI 问书";',
  },
  {
    file: "vendor/koodo-reader/src/i18n.tsx",
    text: 'postProcess: ["readerCenterProduct"]',
  },
  {
    file: "vendor/koodo-reader/src/reader-ui/reader/ReaderChrome.tsx",
    text: 'aria-label="回到书库"',
  },
  {
    file: "vendor/koodo-reader/src/reader-ui/reader/ReaderOperations.tsx",
    pattern: /active\s*\?\s*['"]退出全屏['"]\s*:\s*['"]全屏['"]/,
    description: "fullscreen command state",
  },
  {
    file: "vendor/koodo-reader/src/containers/panels/operationPanel/component.tsx",
    text: 'window.addEventListener("resize", this.handleFullscreenChange)',
  },
  {
    file: "vendor/koodo-reader/src/utils/reader/mouseEvent.ts",
    text: '{ type: "reader-center:navigate-library" }',
  },
  {
    file: "vendor/koodo-reader/src/containers/viewer/component.tsx",
    text: "private resizeTimer: ReturnType<typeof setTimeout> | null = null",
  },
  {
    file: "vendor/koodo-reader/src/containers/viewer/component.tsx",
    text: "clearTimeout(this.resizeTimer)",
  },
];

const NOTICE_FILE =
  "vendor/koodo-reader/src/containers/settings/openSourceSetting/component.tsx";
const NOTICE_REQUIREMENTS = [
  "GNU Affero General Public License",
  "https://github.com/koodo-reader/koodo-reader",
  "https://github.com/koodo-reader/kookit",
  "WITHOUT ANY WARRANTY",
];

export function auditReaderCenterSource(projectRoot) {
  const violations = [];
  for (const rule of ACTIVE_SURFACE_RULES) {
    const absolutePath = resolve(projectRoot, rule.file);
    let source;
    try {
      source = readFileSync(absolutePath, "utf8");
    } catch {
      violations.push(`${rule.file}: missing active product file`);
      continue;
    }
    for (const pattern of rule.patterns) {
      if (pattern.test(source)) {
        violations.push(`${rule.file}: forbidden ${pattern.source}`);
      }
      pattern.lastIndex = 0;
    }
  }

  for (const requirement of ACTIVE_SURFACE_REQUIREMENTS) {
    let source = "";
    try {
      source = readFileSync(resolve(projectRoot, requirement.file), "utf8");
    } catch {
      violations.push(`${requirement.file}: missing active product file`);
      continue;
    }
    const present = requirement.pattern ? requirement.pattern.test(source) : source.includes(requirement.text);
    if (!present) {
      violations.push(`${requirement.file}: missing ${requirement.description || requirement.text}`);
    }
  }

  let notice = "";
  try {
    notice = readFileSync(resolve(projectRoot, NOTICE_FILE), "utf8");
  } catch {
    violations.push(`${NOTICE_FILE}: missing open-source notice`);
    return violations;
  }
  for (const requiredText of NOTICE_REQUIREMENTS) {
    if (!notice.includes(requiredText)) {
      violations.push(`${NOTICE_FILE}: missing ${requiredText}`);
    }
  }
  return violations;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const violations = auditReaderCenterSource(process.cwd());
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Reader Center runtime audit passed.");
  }
}
