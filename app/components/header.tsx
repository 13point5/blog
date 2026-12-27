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
          Sriraam<span>.</span>
        </Link>
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
          Home
        </Link>
        <Link href="/blog" aria-current={pathname === "/blog" ? "page" :
          pathname.startsWith("/blog/") ? "location" : undefined}>
          Blog
        </Link>
        <SettingsDropdown />
      </nav>
    </header>
  );
}
