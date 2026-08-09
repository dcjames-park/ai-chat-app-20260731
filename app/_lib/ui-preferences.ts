export type ThemeMode = "light" | "dark" | "system";
export type FontSizePref = "sm" | "md" | "lg";

export interface UiPreferences {
  theme: ThemeMode;
  fontSize: FontSizePref;
}

export const UI_PREFERENCES_STORAGE_KEY = "ai-memo-ui-preferences";

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  theme: "system",
  fontSize: "md",
};

export function parseUiPreferences(value: unknown): UiPreferences {
  if (typeof value !== "object" || value === null) {
    return { ...DEFAULT_UI_PREFERENCES };
  }

  const raw = value as { theme?: unknown; fontSize?: unknown };
  const theme =
    raw.theme === "light" || raw.theme === "dark" || raw.theme === "system"
      ? raw.theme
      : DEFAULT_UI_PREFERENCES.theme;
  const fontSize =
    raw.fontSize === "sm" || raw.fontSize === "md" || raw.fontSize === "lg"
      ? raw.fontSize
      : DEFAULT_UI_PREFERENCES.fontSize;

  return { theme, fontSize };
}

export function loadUiPreferences(): UiPreferences {
  if (typeof window === "undefined") {
    return { ...DEFAULT_UI_PREFERENCES };
  }

  try {
    const raw = window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UI_PREFERENCES };
    return parseUiPreferences(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_UI_PREFERENCES };
  }
}

export function saveUiPreferences(preferences: UiPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      UI_PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferences)
    );
  } catch {
    // 저장 실패는 무시한다.
  }
}

export function resolveDarkClass(
  theme: ThemeMode,
  prefersDark: boolean
): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return prefersDark;
}

export function applyUiPreferences(preferences: UiPreferences): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  root.classList.toggle("dark", resolveDarkClass(preferences.theme, prefersDark));
  root.dataset.fontSize = preferences.fontSize;
}
