"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "../providers/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function SettingsDropdown() {
  const { theme, setTheme, fontFamily, setFontFamily } = useTheme();

  return (
    <div className="reading-tools">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className="type-trigger" aria-label="Reading font">
          Aa
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="bg-background">
          <DropdownMenuRadioGroup
            value={fontFamily}
            onValueChange={(value) => {
              if (value === "serif" || value === "sans" || value === "dyslexia") {
                setFontFamily(value);
              }
            }}
          >
            <DropdownMenuRadioItem value="serif">Serif</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="sans">Sans serif</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dyslexia">OpenDyslexic</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        type="button"
        aria-label="Dark mode"
        aria-pressed={theme === "dark"}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        <Moon className="dark:hidden" size={20} strokeWidth={1.7} />
        <Sun className="hidden dark:block" size={21} strokeWidth={1.7} />
      </button>
    </div>
  );
}
