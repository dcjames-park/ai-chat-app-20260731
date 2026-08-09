"use client";

import type { ReactNode } from "react";
import { Moon, Sun, Type } from "lucide-react";
import { useUiPreferences } from "@/app/_hooks/useUiPreferences";
import type { FontSizePref, ThemeMode } from "@/app/_lib/ui-preferences";
import { cn } from "@/lib/utils";

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
  { value: "system", label: "시스템" },
];

const FONT_OPTIONS: { value: FontSizePref; label: string }[] = [
  { value: "sm", label: "작게" },
  { value: "md", label: "보통" },
  { value: "lg", label: "크게" },
];

export function SidebarSettingsPanel() {
  const { preferences, setTheme, setFontSize } = useUiPreferences();

  return (
    <div className="space-y-3 px-1 py-1">
      <PreferenceRow
        icon={<Sun className="h-3.5 w-3.5 dark:hidden" />}
        darkIcon={<Moon className="hidden h-3.5 w-3.5 dark:block" />}
        label="테마"
      >
        <SegmentedControl
          options={THEME_OPTIONS}
          value={preferences.theme}
          onChange={setTheme}
          ariaLabel="테마 선택"
        />
      </PreferenceRow>
      <PreferenceRow icon={<Type className="h-3.5 w-3.5" />} label="글자">
        <SegmentedControl
          options={FONT_OPTIONS}
          value={preferences.fontSize}
          onChange={setFontSize}
          ariaLabel="글자 크기 선택"
        />
      </PreferenceRow>
    </div>
  );
}

function PreferenceRow({
  icon,
  darkIcon,
  label,
  children,
}: {
  icon: ReactNode;
  darkIcon?: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800/70 dark:text-muted-foreground">
        {icon}
        {darkIcon}
        {label}
      </div>
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid grid-cols-3 gap-1 rounded-lg bg-sky-100/70 p-0.5 dark:bg-muted"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-md px-1 py-1 text-[11px] font-medium transition-colors",
              selected
                ? "bg-white text-sky-950 shadow-sm dark:bg-background dark:text-foreground"
                : "text-sky-800/70 hover:text-sky-950 dark:text-muted-foreground dark:hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
