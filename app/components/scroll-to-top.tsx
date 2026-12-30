"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

export function ScrollToTop() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    // The router can keep a heading in view even when it's behind the sticky header.
    if (previousPath.current !== pathname && !window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
    previousPath.current = pathname;

    // Let the browser restore the saved position on Back and Forward.
    function onPopState() {
      previousPath.current = window.location.pathname;
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [pathname]);

  return null;
}
