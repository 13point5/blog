"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { PostCard } from "@/app/blog/utils";
import { useTheme } from "@/app/providers/theme-provider";

const W = 200;
const H = 84;
type P = { x: number; y: number };

/** Up is Lumos, down is Nox, a loop is Accio. */
function readGesture(path: P[]) {
  if (path.length < 4) return null;
  const xs = path.map((p) => p.x);
  const ys = path.map((p) => p.y);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (size < 16) return null;
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  const a = path[0];
  const b = path[path.length - 1];
  if (Math.hypot(a.x - b.x, a.y - b.y) < size * 0.5 && len > size * 2.1) return "accio";
  if (Math.abs(b.y - a.y) < size * 0.4) return null;
  return b.y < a.y ? "lumos" : "nox";
}

export function Wand({ posts }: { posts: PostCard[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const path = useRef<P[]>([]);
  const sparks = useRef<(P & { vx: number; vy: number; life: number })[]>([]);
  const { setTheme } = useTheme();
  const router = useRouter();
  const [said, setSaid] = useState("");

  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    const id = window.setInterval(() => {
      c.fillStyle = "#101d29";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#1d3344";
      for (let i = 0; i < 40; i++) c.fillRect((i * 67) % W, (i * 41) % H, 1, 1);
      sparks.current = sparks.current.filter((s) => s.life-- > 0);
      for (const s of sparks.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.04;
        c.fillStyle = s.life > 12 ? "#fff6d8" : s.life > 6 ? "#ffd06a" : "#b96a1e";
        const z = s.life > 10 ? 2 : 1;
        c.fillRect(Math.round(s.x), Math.round(s.y), z, z);
      }
    }, 40);
    return () => window.clearInterval(id);
  }, []);

  const cast = (spell: string | null, x: number, y: number) => {
    if (spell === "lumos" || spell === "nox") {
      setTheme(spell === "lumos" ? "light" : "dark", { x, y });
      setSaid(spell === "lumos" ? "Lumos!" : "Nox.");
    } else if (spell === "accio" && posts.length) {
      const p = posts[Math.floor(Math.random() * posts.length)];
      setSaid(`Accio "${p.title}"!`);
      window.setTimeout(() => router.push(`/blog/${p.slug}`), 700);
    } else setSaid("It fizzled. Try a bigger swish.");
  };

  const add = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    const p = { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H };
    path.current.push(p);
    for (let i = 0; i < 3; i++)
      sparks.current.push({ ...p, vx: (Math.random() - 0.5) * 1.1, vy: (Math.random() - 0.5) * 1.1, life: 12 + Math.random() * 12 });
  };
  const center = (e: React.MouseEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2] as const;
  };

  return (
    <div>
      <p className="text-foreground-muted mb-3">
        Swish up for Lumos, down for Nox, or draw a loop for Accio, which fetches a post.
      </p>
      <canvas
        ref={ref}
        width={W}
        height={H}
        className="toy-canvas w-full cursor-crosshair"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          path.current = [];
          add(e);
        }}
        onPointerMove={(e) => path.current.length > 0 && add(e)}
        onPointerUp={(e) => {
          cast(readGesture(path.current), e.clientX, e.clientY);
          path.current = [];
        }}
        onPointerCancel={() => (path.current = [])}
      />
      <div className="flex flex-wrap items-center gap-2 mt-4">
        {["lumos", "nox", "accio"].map((s) => (
          <button key={s} type="button" className="px-btn" onClick={(e) => cast(s, ...center(e))}>
            {s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
        <p className="text-sm text-foreground-muted ml-2" role="status">
          {said || "On a keyboard you can also type a spell anywhere on this site."}
        </p>
      </div>
    </div>
  );
}
