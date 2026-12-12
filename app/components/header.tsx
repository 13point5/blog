"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Popover } from "radix-ui";
import { ArrowRight, Gamepad2 } from "lucide-react";
import { ThemeToggle } from "./settings-dropdown";

const notes = [
  "I’m Pip. I look after the library. There’s a book in there I can’t open on my own.",
  "Try the moon in the corner. Someone stays up very late in the tallest tower.",
  "If you find a loose page, please bring it back. I’m running out of bookmarks.",
];

function Owl() {
  const [note, setNote] = useState(0);

  return (
    <Popover.Root onOpenChange={(open) => {
      if (!open) setNote((current) => (current + 1) % notes.length);
    }}>
      <Popover.Trigger className="owl-button" aria-label="Talk to Pip the owl">
        <Image src="/art/owl.webp" alt="" width={46} height={44} unoptimized />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label="A note from Pip" className="owl-note" sideOffset={6} align="start" collisionPadding={14}>
          <p>{notes[note]}</p>
          <Popover.Close asChild>
            <Link href="/explore">Visit the library <ArrowRight size={16} /></Link>
          </Popover.Close>
          <Popover.Arrow width={16} height={8} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function Header() {
  const pathname = usePathname();
  if (pathname.startsWith("/blog/") || pathname === "/explore") return null;

  return (
    <header className="site-header" data-home={pathname === "/"}>
      <nav aria-label="Main" className="shell main-nav">
        <Owl />
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
          Home
        </Link>
        <Link href="/blog" aria-current={pathname === "/blog" ? "page" : undefined}>
          Writing
        </Link>
        <Link href="/about" aria-current={pathname === "/about" ? "page" : undefined}>
          About
        </Link>
        <Link href="/explore" className="explore-link">
          <Gamepad2 size={21} strokeWidth={1.75} />
          Explore
        </Link>
        <ThemeToggle />
      </nav>
    </header>
  );
}
