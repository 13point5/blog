"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const never = () => () => {};
const visiting = () => {
  try {
    return sessionStorage.getItem("lw-visit") === "1";
  } catch {
    return false;
  }
};

/** Shown on posts that were opened from inside the game. */
export function BackToGame() {
  const path = usePathname();
  const show = useSyncExternalStore(never, visiting, () => false);
  if (!show || path === "/play") return null;
  return (
    <Link
      href="/play"
      className="fixed left-1/2 z-50 -translate-x-1/2 border-2 border-[#0b1a20] bg-[#ffc65a] px-4 py-2.5 text-base font-semibold text-[#2b1604] shadow-lg"
      style={{ bottom: "max(16px, env(safe-area-inset-bottom))" }}
    >
      Back to the game
    </Link>
  );
}
