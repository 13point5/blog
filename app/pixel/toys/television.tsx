"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PostCard } from "@/app/blog/utils";
import { useCalm } from "../store";

/** Every post gets the "next episode" preview an anime would give it. */
export function Television({ posts, power }: { posts: PostCard[]; power: boolean }) {
  const [ch, setCh] = useState(0);
  const lines = useRef<HTMLCanvasElement>(null);
  const fuzz = useRef(5);
  const calm = useCalm();
  const post = posts[ch % posts.length];

  useEffect(() => {
    const c = lines.current?.getContext("2d");
    if (!c) return;
    const W = 200;
    const H = 112;
    const draw = () => {
      c.clearRect(0, 0, W, H);
      if (!power) {
        c.fillStyle = "#05090d";
        c.fillRect(0, 0, W, H);
        return;
      }
      if (fuzz.current > 0) {
        fuzz.current--;
        for (let y = 0; y < H; y += 2)
          for (let x = 0; x < W; x += 2) {
            c.fillStyle = ["#0c1218", "#5b6a74", "#dfe8ea"][Math.floor(Math.random() * 3)];
            c.fillRect(x, y, 2, 2);
          }
        return;
      }
      // speed lines from the edge towards the middle
      c.fillStyle = "rgba(255,255,255,.85)";
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2;
        const from = 0.62 + Math.random() * 0.3;
        for (let r = from; r < 1.25; r += 0.012) {
          const w = r > 0.95 ? 2 : 1;
          c.fillRect(Math.round(W / 2 + (Math.cos(a) * r * W) / 2), Math.round(H / 2 + (Math.sin(a) * r * W) / 2), w, 1);
        }
      }
      c.fillStyle = "#05090d";
      c.fillRect(0, 0, W, 9);
      c.fillRect(0, H - 9, W, 9);
    };
    draw();
    const id = window.setInterval(draw, calm ? 1200 : 110);
    return () => window.clearInterval(id);
  }, [ch, power, calm]);

  if (!post) return null;
  return (
    <div className="grid sm:grid-cols-[1.2fr_1fr] gap-6 items-center">
      <div className="relative overflow-hidden px-box" style={{ "--edge": "#3a2413" } as React.CSSProperties}>
        {post.image && <Image src={post.image} alt="" width={240} height={135} unoptimized className="px block w-full h-auto" />}
        <canvas ref={lines} width={200} height={112} className="px absolute inset-0 w-full h-full" aria-hidden="true" />
      </div>
      <div role="status">
        {power ? (
          <>
            <p className="text-sm text-foreground-muted">On the next episode</p>
            <h3 className="text-xl leading-snug mt-1 mb-2">{post.title}</h3>
            <p className="text-foreground-muted text-[0.9375rem] mb-4">{post.summary}</p>
            <div className="flex flex-wrap gap-2">
              <Link className="px-btn" href={`/blog/${post.slug}`}>
                Watch it
              </Link>
              <button
                type="button"
                className="px-btn"
                onClick={() => {
                  fuzz.current = calm ? 0 : 5;
                  setCh((v) => v + 1);
                }}
              >
                Change channel
              </button>
            </div>
          </>
        ) : (
          <p className="text-foreground-muted">No signal. Somebody turned the reactor off.</p>
        )}
      </div>
    </div>
  );
}
