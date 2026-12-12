"use client";

import { MoonStar, Sun } from "lucide-react";
import { type FontFamily, useTheme } from "../providers/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
    >
      <span className="dark:hidden">
        <MoonStar aria-hidden size={21} strokeWidth={1.65} />
        <span className="sr-only">Switch to night</span>
      </span>
      <span className="hidden dark:block">
        <Sun aria-hidden size={22} strokeWidth={1.65} />
        <span className="sr-only">Switch to day</span>
      </span>
    </button>
  );
}

export function SettingsDropdown({ beforeChange }: { beforeChange?: () => void }) {
  const { fontFamily, setFontFamily } = useTheme();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="icon-button type-trigger" aria-label="Reading font">
          Aa
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent portalled={false} align="end" className="p-2 min-w-48">
        <DropdownMenuLabel className="text-xs text-foreground-muted">
          Reading font
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={fontFamily}
          onValueChange={(value) => {
            beforeChange?.();
            setFontFamily(value as FontFamily);
          }}
        >
          <DropdownMenuRadioItem value="serif" className="min-h-11 text-lg" style={{ fontFamily: '"Newsreader Variable", serif' }}>
            Serif
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="sans" className="min-h-11 text-base" style={{ fontFamily: '"Geist Variable", sans-serif' }}>
            Sans serif
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dyslexia" className="min-h-11" style={{ fontFamily: "OpenDyslexic" }}>
            OpenDyslexic
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
