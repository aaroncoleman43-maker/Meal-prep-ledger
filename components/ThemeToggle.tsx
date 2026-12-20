"use client";
import { setThemeAction } from "@/server/actions/body";

/** Manual light/dark toggle. It wins over the system setting either way. */
export function ThemeToggle() {
  const flip = () => {
    const root = document.documentElement;
    const sysDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const current = root.dataset.theme ?? (sysDark ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    void setThemeAction({ theme: next });
  };
  return (
    <button type="button" className="icon-btn" onClick={flip} aria-label="Switch light or dark theme" title="Light or dark theme">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
    </button>
  );
}
