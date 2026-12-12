"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUp, List, X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { Section } from "@/lib/article-headings";
import { SettingsDropdown, ThemeToggle } from "./settings-dropdown";

type ContentsProps = {
  sections: Section[];
  active: string;
  onSelect?: () => void;
};

function Contents({ sections, active, onSelect }: ContentsProps) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = nav.current;
    const current = list?.querySelector("[aria-current]");
    if (!list || !current) return;
    const bounds = list.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    if (item.bottom > bounds.bottom || item.top < bounds.top) {
      list.scrollTop += item.top - bounds.top - bounds.height / 2;
    }
  }, [active]);

  return (
    <nav aria-label="Table of contents" className="toc-links" ref={nav}>
      {sections.map(({ id, title, depth }) => (
        <a
          key={id}
          href={`#${id}`}
          className={depth > 0 ? "subheading" : undefined}
          aria-current={active === id ? "location" : undefined}
          onClick={onSelect}
        >
          {title}
        </a>
      ))}
    </nav>
  );
}

function ContentsSheet({ sections, active }: ContentsProps) {
  const [open, setOpen] = useState(false);
  const selected = useRef(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="contents-trigger">
        <List size={18} aria-hidden /> Contents
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-backdrop" />
        <Dialog.Content
          className="contents-sheet"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // A section link moves focus to the matching heading.
            if (selected.current) event.preventDefault();
            selected.current = false;
          }}
        >
          <div className="sheet-heading">
            <Dialog.Title>Contents</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Close contents">
              <X size={21} />
            </Dialog.Close>
          </div>
          <Contents
            sections={sections}
            active={active}
            onSelect={() => {
              selected.current = true;
              setOpen(false);
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Reader({ sections, children }: {
  sections: Section[];
  children: React.ReactNode;
}) {
  const [active, setActive] = useState("top");
  const bar = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  function keepReadingPosition() {
    const article = body.current;
    if (!article || !window.scrollY) return;
    const top = (bar.current?.offsetHeight ?? 0) + 8;
    const anchor = Array.from(article.querySelectorAll(".prose > *"))
      .find((element) => element.getBoundingClientRect().bottom > top);
    if (!anchor) return;
    const offset = anchor.getBoundingClientRect().top;
    const restore = () => {
      if (anchor.isConnected) window.scrollBy(0, anchor.getBoundingClientRect().top - offset);
    };
    requestAnimationFrame(() => {
      restore();
      // The first use of a font can change line breaks again after loading.
      document.fonts.ready.then(restore);
    });
  }

  useEffect(() => {
    const headings = sections.map(({ id }) => document.getElementById(id));
    const article = body.current;
    if (!article) return;

    const updatePosition = () => {
      const top = (bar.current?.offsetHeight ?? 0) + 48;
      const remaining = article.getBoundingClientRect().bottom - window.innerHeight;
      const total = window.scrollY + remaining;
      const fraction = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 1;
      if (progress.current) progress.current.style.transform = `scaleX(${fraction})`;

      let current = "top";
      for (const heading of headings) {
        if (!heading) continue;
        if (remaining > 1 && heading.getBoundingClientRect().top > top) break;
        current = heading.id;
      }
      setActive(current);
    };
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(article);
    window.addEventListener("scroll", updatePosition, { passive: true });
    window.addEventListener("resize", updatePosition);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [sections]);

  const links = [{ id: "top", title: "Introduction", depth: 0 }, ...sections];

  return (
    <>
      <div className="reader-toolbar" ref={bar}>
        <nav aria-label="Reading controls">
          <Link href="/" aria-label="Home" className="reader-home">
            <Image src="/art/owl.webp" width={38} height={37} alt="" unoptimized />
          </Link>
          <Link className="back-to-writing" href="/blog">
            <ArrowLeft size={17} aria-hidden /> Writing
          </Link>
          {sections.length > 0 && <ContentsSheet sections={links} active={active} />}
          <SettingsDropdown beforeChange={keepReadingPosition} />
          <ThemeToggle />
        </nav>
        <div aria-hidden className="reading-progress" ref={progress} />
      </div>
      <div className="reading-layout">
        {sections.length > 0 && (
          <aside className="reader-sidebar">
            <h2>Contents</h2>
            <Contents sections={links} active={active} />
          </aside>
        )}
        <div className="reader-body" ref={body}>
          {children}
          <div className="article-end">
            <Link href="/blog"><ArrowLeft size={17} /> All posts</Link>
            <a href="#top">Back to top <ArrowUp size={17} /></a>
          </div>
        </div>
      </div>
    </>
  );
}
