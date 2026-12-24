"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { PostCard } from "@/app/blog/utils";
import { useTheme } from "@/app/providers/theme-provider";
import { readPosts } from "./store";

/** Typing lumos, nox or accio anywhere on the page casts it. */
export function Spells({ posts }: { posts: PostCard[] }) {
  const { setTheme } = useTheme();
  const router = useRouter();
  const typed = useRef("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      if (el?.closest("input, textarea, select, [contenteditable='true'], [data-keys]")) return;
      typed.current = (typed.current + e.key.toLowerCase()).slice(-5);
      const said = (w: string) => typed.current.endsWith(w);
      if (said("lumos")) setTheme("light");
      else if (said("nox")) setTheme("dark");
      else if (said("accio")) {
        const read = readPosts.get();
        const here = window.location.pathname;
        const rest = posts.filter((p) => here !== `/blog/${p.slug}`);
        const fresh = rest.filter((p) => !read.includes(p.slug));
        const pool = fresh.length ? fresh : rest;
        if (pool.length) router.push(`/blog/${pool[Math.floor(Math.random() * pool.length)].slug}`);
      } else return;
      typed.current = "";
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [posts, router, setTheme]);

  return null;
}
