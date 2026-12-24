import { getReaderAppearance } from "../../pages/manager/readerAppearance";
import {
  ConfigService,
  KookitConfig,
} from "../../assets/lib/kookit-extra-browser.min";

export const READER_CONTENT_THEME_MODE_KEY = "readerCenterContentThemeMode";
export const READER_UI_THEME_ATTRIBUTE = "data-reader-ui-theme";

export type ReaderContentThemeMode = "follow" | "manual";
export type ReaderShellTheme = "light" | "dark";

type ReaderThemePreset = {
  key: string;
  backgroundColor: string;
  textColor: string;
};

export function readReaderSystemPrefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function resolveReaderShellTheme(
  appSkin: string = getReaderAppearance() === "dark" ? "night" : "light",
  prefersDark: boolean = readReaderSystemPrefersDark()
): ReaderShellTheme {
  if (appSkin === "night") return "dark";
  if (appSkin === "system") return prefersDark ? "dark" : "light";
  return "light";
}

function getPreset(key: "light" | "night"): ReaderThemePreset | undefined {
  const lightPreset = KookitConfig.PresetThemeList.find(
    (item) => item.key === "light"
  );
  const nightPreset = KookitConfig.PresetThemeList.find(
    (item) => item.key === "night"
  );
  return (key === "night" ? nightPreset : lightPreset) as
    | ReaderThemePreset
    | undefined;
}

export function readReaderContentThemeMode(): ReaderContentThemeMode {
  const stored = ConfigService.getReaderConfig(READER_CONTENT_THEME_MODE_KEY);
  if (stored === "follow" || stored === "manual") return stored;

  // Backward-compatible migration: only the untouched/default light palette
  // opts into Follow automatically. Any legacy sepia/green/night/custom
  // palette is treated as an intentional manual choice.
  const background = ConfigService.getReaderConfig("backgroundColor") || "";
  const text = ConfigService.getReaderConfig("textColor") || "";
  const light = getPreset("light");
  if (!background && !text) return "follow";
  if (
    light &&
    (background === light.backgroundColor ||
      background === "rgba(255,255,255,1)") &&
    (text === light.textColor || text === "rgba(0,0,0,1)")
  ) {
    return "follow";
  }
  return "manual";
}

export function applyReaderContentThemeFollow(
  prefersDark: boolean = readReaderSystemPrefersDark()
): {
  theme: ReaderShellTheme;
  applied: boolean;
  backgroundColor?: string;
  textColor?: string;
} {
  const theme = getReaderAppearance();
  if (readReaderContentThemeMode() !== "follow") {
    return { theme, applied: false };
  }

  const preset = getPreset(theme === "dark" ? "night" : "light");
  if (!preset) return { theme, applied: false };

  ConfigService.setReaderConfig("backgroundColor", preset.backgroundColor);
  ConfigService.setReaderConfig("textColor", preset.textColor);
  return {
    theme,
    applied: true,
    backgroundColor: preset.backgroundColor,
    textColor: preset.textColor,
  };
}
