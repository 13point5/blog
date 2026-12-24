"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PostCard } from "@/app/blog/utils";
import { useTheme } from "@/app/providers/theme-provider";
import { readPosts, useCalm } from "./store";

const W = 320;
const H = 180;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** Windows of the castle, in art pixels: x, y, width, height. */
const WINDOWS = [
  [148, 57, 13, 22],
  [87, 78, 26, 16],
  [200, 71, 18, 12],
  [162, 38, 7, 8],
  [112, 61, 15, 7],
  [182, 64, 11, 8],
  [119, 76, 9, 6],
];

const PERCH = { x: 254, y: 16 };

export function Hero({ posts }: { posts: PostCard[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const read = readPosts.use();
  const [tip, setTip] = useState<number | null>(null);
  const shown = posts.slice(0, WINDOWS.length);
  const lit = shown.filter((p) => read.includes(p.slug)).length;

  return (
    <section className="hero" aria-label="A castle by a lake">
      <div className="hero-stage" ref={stage}>
        <Image className="hero-day" src="/pixel/castle-day.webp" alt="" width={W} height={H} unoptimized priority />
        <Image className="hero-night" src="/pixel/castle-night.webp" alt="" width={W} height={H} unoptimized priority />
        <Ambient full={shown.length > 0 && lit === shown.length} />
        {shown.map((p, i) => {
          const [x, y, w, h] = WINDOWS[i];
          return (
            <Link
              key={p.slug}
              href={`/blog/${p.slug}`}
              className="hero-win"
              data-read={read.includes(p.slug)}
              aria-label={p.title}
              style={
                {
                  left: pct(x, W),
                  top: pct(y, H),
                  width: pct(w, W),
                  height: pct(h, H),
                  "--d": `${i}s`,
                } as React.CSSProperties
              }
              onMouseEnter={() => setTip(i)}
              onMouseLeave={() => setTip(null)}
              onFocus={() => setTip(i)}
              onBlur={() => setTip(null)}
            >
              <Image src={`/pixel/win${i}.png`} alt="" width={w} height={h} unoptimized />
            </Link>
          );
        })}
        {tip !== null && (
          <span
            className="hero-tip px-box"
            style={{
              left: pct(WINDOWS[tip][0] + WINDOWS[tip][2] / 2, W),
              top: pct(WINDOWS[tip][1] + WINDOWS[tip][3] + 5, H),
            }}
          >
            {shown[tip].title}
          </span>
        )}
        <Owl posts={posts} stage={stage} />
      </div>
      <p className="sr-only">
        Each window of the castle is a blog post. A window stays lit once you have read its post.
      </p>
    </section>
  );
}

export function CastleNote({ posts }: { posts: PostCard[] }) {
  const read = readPosts.use();
  const { theme, setTheme } = useTheme();
  const shown = posts.slice(0, WINDOWS.length);
  const lit = shown.filter((p) => read.includes(p.slug)).length;
  return (
    <p className="text-sm text-foreground-muted">
      {lit === shown.length
        ? "Every window is lit. Thank you for reading all of it!"
        : `Each castle window is a post, and it stays lit once you've read it. ${lit} of ${shown.length} lit.`}{" "}
      <button
        type="button"
        className="underline underline-offset-4 decoration-2 cursor-pointer hover:text-foreground py-1"
        onClick={(e) =>
          setTheme(theme === "dark" ? "light" : "dark", { x: e.clientX, y: e.clientY })
        }
      >
        <span className="dark:hidden">Cast Nox</span>
        <span className="hidden dark:inline">Cast Lumos</span>
      </button>
    </p>
  );
}

type Mode = "perch" | "leave" | "back" | "letter";

function paint(
  el: HTMLElement | null,
  st: HTMLElement | null,
  sheet: "owl" | "fly",
  frame: number,
  x: number,
  y: number,
  flip = false,
) {
  if (!el || !st) return;
  const k = st.clientWidth / W;
  const [w, h, n] = sheet === "owl" ? [24, 24, 5] : [32, 28, 3];
  el.style.width = `${w * k}px`;
  el.style.height = `${h * k}px`;
  el.style.backgroundImage = `url(/pixel/${sheet === "owl" ? "owl" : "owl-fly"}.png)`;
  el.style.backgroundSize = `${w * n * k}px ${h * k}px`;
  el.style.backgroundPosition = `${-frame * w * k}px 0`;
  el.style.transform = `translate(${Math.round(x) * k}px, ${Math.round(y) * k}px)${flip ? " scaleX(-1)" : ""}`;
}

function Owl({ posts, stage }: { posts: PostCard[]; stage: React.RefObject<HTMLDivElement | null> }) {
  const btn = useRef<HTMLButtonElement>(null);
  const mode = useRef<Mode>("perch");
  const t0 = useRef(0);
  const look = useRef(0);
  const calm = useCalm();
  const [post, setPost] = useState<PostCard | null>(null);

  useEffect(() => {
    const draw = (sheet: "owl" | "fly", frame: number, x: number, y: number, flip?: boolean) =>
      paint(btn.current, stage.current, sheet, frame, x, y, flip);
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 66) return;
      last = t;
      const flap = Math.floor(t / 130) % 2;
      if (mode.current === "leave" || mode.current === "back") {
        if (!t0.current) t0.current = t;
        const p = Math.min(1, (t - t0.current) / 1500);
        const out = mode.current === "leave";
        const e = out ? p * p : 1 - (1 - p) * (1 - p);
        const x = out ? PERCH.x + (-40 - PERCH.x) * e : -40 + (PERCH.x + 40) * e;
        const y = PERCH.y - Math.sin((out ? p : p) * Math.PI) * 11 + (out ? -e * 9 : (1 - e) * 16);
        draw("fly", out ? (flap ? 2 : 1) : flap, x, y, !out);
        if (p === 1) {
          t0.current = 0;
          mode.current = out ? "back" : "letter";
        }
        return;
      }
      const blink = t % 4200 < 160;
      draw("owl", blink ? 1 : mode.current === "letter" ? 4 : look.current, PERCH.x, PERCH.y);
    };
    if (calm) {
      const still = () => draw("owl", post ? 4 : 0, PERCH.x, PERCH.y);
      still();
      window.addEventListener("resize", still);
      return () => window.removeEventListener("resize", still);
    }
    raf = requestAnimationFrame(tick);
    const move = (e: PointerEvent) => {
      const b = btn.current?.getBoundingClientRect();
      if (!b) return;
      const dx = e.clientX - (b.left + b.width / 2);
      look.current = Math.abs(dx) < b.width ? 0 : dx < 0 ? 2 : 3;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, [calm, stage, post]);

  const send = () => {
    if (!posts.length || mode.current === "leave" || mode.current === "back") return;
    const read = readPosts.get();
    const fresh = posts.filter((p) => !read.includes(p.slug) && p.slug !== post?.slug);
    const pool = fresh.length ? fresh : posts;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (calm) {
      setPost(next);
      return;
    }
    setPost(null);
    mode.current = "leave";
    t0.current = 0;
    window.setTimeout(() => setPost(next), 3150);
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="hero-owl sprite"
        aria-label="Send the owl to fetch a post"
        onClick={send}
      />
      {post && <Letter post={post} onClose={() => { setPost(null); mode.current = "perch"; }} />}
    </>
  );
}

function Letter({ post, onClose }: { post: PostCard; onClose: () => void }) {
  return (
    <div className="hero-letter px-box p-4" role="status">
      <p className="text-sm text-foreground-muted">The owl brought you</p>
      <p className="font-heading text-lg leading-snug mt-0.5 mb-3">{post.title}</p>
      <div className="flex gap-3">
        <Link className="px-btn" href={`/blog/${post.slug}`}>
          Read it
        </Link>
        <button type="button" className="px-btn" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** Stars and water, one art pixel at a time. */
function Ambient({ full }: { full: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const calm = useCalm();

  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c || calm) return;
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const stars = Array.from({ length: 34 }, () => {
      const y = 4 + r() * 52;
      let x = 20 + r() * 280;
      if (x > 90 && x < 230) x = x < 160 ? x - 73 : x + 70;
      return { x: Math.round(x), y: Math.round(y), p: r() * 9 };
    });
    const water = Array.from({ length: 44 }, () => ({
      x: 26 + r() * 180,
      y: Math.round(155 + r() * 15),
      p: r() * 7,
      w: 2 + Math.round(r() * 3),
    }));
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; hue: string };
    let sparks: Spark[] = [];
    let seen = true;
    let n = 0;
    const frame = () => {
      if (!seen || document.hidden) return;
      n++;
      const dark = document.documentElement.classList.contains("dark");
      const t = n / 8;
      c.clearRect(0, 0, W, H);
      if (dark)
        for (const s of stars) {
          const v = Math.sin(t * 1.3 + s.p);
          if (v < 0.2) continue;
          c.fillStyle = v > 0.85 ? "#fff" : "#9fc7d2";
          c.fillRect(s.x, s.y, 1, 1);
          if (v > 0.93) {
            c.fillRect(s.x - 1, s.y, 3, 1);
            c.fillRect(s.x, s.y - 1, 1, 3);
          }
        }
      c.fillStyle = dark ? "rgba(150,215,230,.55)" : "rgba(255,255,255,.75)";
      for (const s of water)
        if (Math.sin(t * 1.1 + s.p) > 0.55) c.fillRect(Math.round(s.x + Math.sin(t / 3 + s.p) * 3), s.y, s.w, 1);
      if (!dark) {
        c.fillStyle = "#3d5a70";
        for (let i = 0; i < 4; i++) {
          const x = Math.round((t * 5 + i * 13) % 380) - 30;
          const y = 38 + (i % 3) * 4 + Math.round(Math.sin(t / 2 + i) * 2);
          const up = (n + i) % 6 < 3;
          c.fillRect(x, y, 1, 1);
          c.fillRect(x - 1, y - (up ? 1 : 0), 1, 1);
          c.fillRect(x + 1, y - (up ? 1 : 0), 1, 1);
          c.fillRect(x - 2, y - (up ? 2 : -1), 1, 1);
          c.fillRect(x + 2, y - (up ? 2 : -1), 1, 1);
        }
      }
      if (full && n % 14 === 0) {
        const x = 40 + Math.random() * 220;
        const y = 12 + Math.random() * 30;
        const hue = ["#ffd98a", "#7de8f2", "#c9a7ff", "#ff9d7a"][Math.floor(Math.random() * 4)];
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const v = i % 2 ? 1.5 : 0.9;
          sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 11, hue });
        }
      }
      sparks = sparks.filter((s) => s.life-- > 0);
      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.9;
        s.vy = s.vy * 0.9 + 0.09;
        c.fillStyle = s.hue;
        c.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
      }
    };
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(cv);
    const id = window.setInterval(frame, 125);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [calm, full]);

  return <canvas ref={ref} width={W} height={H} aria-hidden="true" />;
}
