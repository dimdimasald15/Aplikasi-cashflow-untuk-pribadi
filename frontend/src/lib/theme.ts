"use client";

import { useSyncExternalStore } from "react";
import { IDS, STORAGE_KEY, type ThemeId } from "./themes";

const CHANGE_EVENT = "arus-tenang:theme-change";

function apply(theme: string | null) {
  document.documentElement.dataset.theme = theme && IDS.includes(theme) ? theme : "terang";
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    apply(event.newValue);
    onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function setTheme(theme: ThemeId) {
  apply(theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Penyimpanan diblokir: tema tetap berlaku sampai halaman dimuat ulang.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useTheme(): ThemeId {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme ?? "terang") as ThemeId,
    () => "terang" as ThemeId
  );
}
