"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SettingsDropdown } from "./settings-dropdown";

export function Header() {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    function onScroll() {
      const y = window.scrollY;
      setHidden(y > 100 && y > last);
      last = y;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={hidden ? "masthead tucked" : "masthead"}>
      <nav aria-label="Main" className="paper-width">
        <Link href="/" className="signature" aria-label="Sriraam, home">
          Sriraam
        </Link>
        <Link href="/writing" aria-current={pathname === "/writing" ? "page" :
          pathname.startsWith("/writing/") ? "location" : undefined}>
          Writing
        </Link>
        <SettingsDropdown />
      </nav>
    </header>
  );
}
