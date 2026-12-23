"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import type { Post } from "./content";

// The game reads saved progress and draws on a canvas, so it only runs in the browser.
const GameView = dynamic(() => import("./game-view"), {
  ssr: false,
  loading: () => <p className="lw-loading">Lighting the lanterns...</p>,
});

export function Play({ posts }: { posts: Post[] }) {
  return (
    <>
      <GameView posts={posts} />
      <noscript>
        <p className="lw-loading">
          The game needs JavaScript. <Link href="/">Go to the plain site</Link>
        </p>
      </noscript>
    </>
  );
}
