"use client";

import { createContext, useContext, useLayoutEffect, useState } from "react";

type Theme = "light" | "dark";
export type FontFamily = "serif" | "sans" | "dyslexia";

type Preferences = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  fontFamily: FontFamily;
  setFontFamily: (font: FontFamily) => void;
};

const ThemeContext = createContext<Preferences | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // The inline script applies saved preferences before the first paint.
  const [theme, setTheme] = useState<Theme>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? "dark"
      : "light"
  );
  const [fontFamily, setFontFamily] = useState<FontFamily>(() => {
    if (typeof document === "undefined") return "serif";
    const font = document.documentElement.dataset.font;
    return font === "sans" || font === "dyslexia" ? font : "serif";
  });

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.font = fontFamily;
    try {
      localStorage.setItem("theme", theme);
      localStorage.setItem("fontFamily", fontFamily);
    } catch {
      // Preferences still work for this visit when browser storage is disabled.
    }
  }, [theme, fontFamily]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, fontFamily, setFontFamily }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const preferences = useContext(ThemeContext);
  if (!preferences) throw new Error("Missing ThemeProvider");
  return preferences;
}
