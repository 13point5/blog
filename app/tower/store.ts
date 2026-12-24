"use client";

import { useSyncExternalStore } from "react";

/** A small list of strings kept in localStorage and shared across components. */
function listStore(key: string) {
  const none: string[] = [];
  let cache: string[] | null = null;
  const subs = new Set<() => void>();
  const read = () => {
    if (cache) return cache;
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "[]");
      cache = Array.isArray(v) ? v.map(String) : none;
    } catch {
      cache = none;
    }
    return cache;
  };
  const write = (next: string[]) => {
    cache = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    subs.forEach((f) => f());
  };
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  };
  return {
    use: () => useSyncExternalStore(subscribe, read, () => none),
    get: read,
    add: (v: string) => {
      if (!read().includes(v)) write([...read(), v]);
    },
    toggle: (v: string) =>
      write(read().includes(v) ? read().filter((x) => x !== v) : [...read(), v]),
  };
}

export const readPosts = listStore("read-posts");
export const quests = listStore("quests-done");

const noop = () => () => {};
export const useCalm = () =>
  useSyncExternalStore(
    noop,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
