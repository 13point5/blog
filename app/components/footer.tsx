"use client";

import { usePathname } from "next/navigation";
import { SettingsDropdown } from "./settings-dropdown";
import { Socials } from "./socials";

export function Footer() {
  const pathname = usePathname();
  if (pathname === "/explore") return null;

  return (
    <footer className="site-footer">
      <figure>
        <blockquote>“What I cannot create, I do not understand.”</blockquote>
        <figcaption>Richard Feynman</figcaption>
      </figure>
      <div className="footer-links">
        {pathname !== "/" && <Socials />}
        {!pathname.startsWith("/blog/") && <SettingsDropdown />}
      </div>
    </footer>
  );
}
