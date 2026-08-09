"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  applyUiPreferences,
  DEFAULT_UI_PREFERENCES,
  loadUiPreferences,
  saveUiPreferences,
  type FontSizePref,
  type ThemeMode,
  type UiPreferences,
} from "@/app/_lib/ui-preferences";

let cachedPreferences: UiPreferences | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): UiPreferences {
  cachedPreferences ??= loadUiPreferences();
  return cachedPreferences;
}

function getServerSnapshot(): UiPreferences {
  return DEFAULT_UI_PREFERENCES;
}

function writePreferences(next: UiPreferences): void {
  cachedPreferences = next;
  saveUiPreferences(next);
  applyUiPreferences(next);
  emit();
}

export function useUiPreferences() {
  const preferences = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    applyUiPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (preferences.theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyUiPreferences(preferences);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preferences]);

  const setTheme = useCallback((theme: ThemeMode) => {
    writePreferences({ ...getClientSnapshot(), theme });
  }, []);

  const setFontSize = useCallback((fontSize: FontSizePref) => {
    writePreferences({ ...getClientSnapshot(), fontSize });
  }, []);

  return {
    preferences,
    setTheme,
    setFontSize,
  };
}
