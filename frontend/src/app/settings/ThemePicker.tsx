"use client";

import { setTheme, useTheme } from "@/lib/theme";
import { THEMES } from "@/lib/themes";

export function ThemePicker() {
  const current = useTheme();

  return (
    <fieldset>
      <legend className="sr-only">Pilih tema</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {THEMES.map((theme) => (
          <label key={theme.id} className="cursor-pointer">
            <input type="radio" name="theme" value={theme.id} checked={current === theme.id}
              onChange={() => setTheme(theme.id)} className="peer sr-only" />
            <span className="block overflow-hidden rounded-card border border-hairline-strong peer-checked:border-primary peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-primary">
              {/* Pratinjau memakai token tema itu sendiri */}
              <span aria-hidden="true" data-theme-preview={theme.id} className="block bg-canvas-soft p-3">
                <span className="block rounded-sm bg-canvas p-2">
                  <span className="block h-1.5 w-3/4 rounded-full bg-ink" />
                  <span className="mt-1.5 block h-1.5 w-1/2 rounded-full bg-muted" />
                  <span className="mt-2 flex gap-1">
                    <span className="h-3 w-8 rounded-ctrl bg-primary" />
                    <span className="h-3 w-3 rounded-full bg-lime-ribbon" />
                    <span className="h-3 w-3 rounded-full bg-info" />
                  </span>
                </span>
              </span>
              <span className="flex min-h-11 items-center justify-between gap-2 bg-canvas px-3 text-sm font-medium text-ink">
                {theme.name}
                {current === theme.id && <span aria-hidden="true" className="text-primary">✓</span>}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
