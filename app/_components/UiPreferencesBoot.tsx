import { UI_PREFERENCES_STORAGE_KEY } from "@/app/_lib/ui-preferences";

/**
 * 하이드레이션 전에 localStorage 테마/글자 크기를 적용해 깜빡임을 줄인다.
 */
export function UiPreferencesBoot() {
  const script = `
(function(){
  try {
    var raw = localStorage.getItem(${JSON.stringify(UI_PREFERENCES_STORAGE_KEY)});
    var prefs = raw ? JSON.parse(raw) : {};
    var theme = prefs.theme === "light" || prefs.theme === "dark" || prefs.theme === "system" ? prefs.theme : "system";
    var fontSize = prefs.fontSize === "sm" || prefs.fontSize === "md" || prefs.fontSize === "lg" ? prefs.fontSize : "md";
    var dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    var root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.dataset.fontSize = fontSize;
  } catch (e) {}
})();`;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: script }}
      suppressHydrationWarning
    />
  );
}
