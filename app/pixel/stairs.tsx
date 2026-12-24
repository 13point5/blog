"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { readPosts, useCalm } from "./store";

export type Door = { href: string; title: string; note?: string };
const DOORS = ["a", "c", "b"] as const; // left, middle, right

/** A staircase that swings to whichever door you point at, then takes you there. */
export function Stairs({ doors, readSlug }: { doors: Door[]; readSlug?: string }) {
  const [at, setAt] = useState(0);
  const [moving, setMoving] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const calm = useCalm();

  // Reaching the stairs means the post above them has been read.
  useEffect(() => {
    if (!readSlug || !root.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && readPosts.add(readSlug), { threshold: 0.3 });
    io.observe(root.current);
    return () => io.disconnect();
  }, [readSlug]);

  const swing = (i: number) => {
    if (i === at) return;
    setAt(i);
    if (calm) return;
    setMoving(true);
    window.setTimeout(() => setMoving(false), 420);
  };

  return (
    <div ref={root}>
      <div className="stairs px-box" data-moving={moving}>
        {DOORS.map((k, i) => (
          <Image
            key={k}
            src={`/pixel/stairs-${k}.webp`}
            alt={i === at ? "A tall stairwell full of paintings, with a staircase leading to one of three doors" : ""}
            width={320}
            height={180}
            unoptimized
            style={{ visibility: i === at ? "visible" : "hidden" }}
          />
        ))}
      </div>
      <ul className="grid sm:grid-cols-3 gap-4 mt-4 list-none p-0">
        {doors.slice(0, 3).map((d, i) => (
          <li key={d.href} className="flex min-w-0">
            <Link
              href={d.href}
              className="px-card flex w-full"
              onMouseEnter={() => swing(i)}
              onFocus={() => swing(i)}
              onClick={(e) => {
                if (calm || i === at || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
                e.preventDefault();
                swing(i);
                window.setTimeout(() => router.push(d.href), 650);
              }}
            >
              <span
                className="px-box block grow p-3.5"
                style={i === at ? ({ "--edge": "var(--lantern)" } as React.CSSProperties) : undefined}
              >
                <span className="block text-sm text-foreground-muted">
                  {d.note ?? ["Left door", "Middle door", "Right door"][i]}
                </span>
                <span className="font-heading block text-lg leading-snug mt-0.5">{d.title}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
