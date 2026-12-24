"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { OwlLife } from "./owl-life";
import { OH, OW } from "./owl-draw";
import { owlMind } from "./policy";
import { drawStair, PX, RISE, STEP, type StairInks } from "./stair-draw";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;

/**
 * The staircase. It lives in the layout, so it survives page changes and glides to its new place.
 *
 * A page says where it goes with an empty [data-newel] element: its centre is the pole, its width
 * is the stairs, its top and bottom are where they start and end. [data-land] marks a landing, and
 * the stairs turn to meet whichever one you're pointing at or reading.
 */
export function Tower() {
  const cv = useRef<HTMLCanvasElement>(null);
  const bridge = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const poke = useRef<() => void>(() => {});

  useEffect(() => poke.current(), [path]);

  useEffect(() => {
    const canvas = cv.current!;
    const c = canvas.getContext("2d")!;
    const still = calm();
    let raf = 0;
    let first = true;
    let dirty = true;
    let inks: StairInks | null = null;
    const now = { cx: 0, r: 0, rot: 0, base: 0 };
    const goal = { ...now };
    let spin = 0;
    let newel: HTMLElement | null = null;
    let land: HTMLElement | null = null;
    let hover: HTMLElement | null = null;
    let top = 0;
    let lastY = window.scrollY;
    let met = 0;

    const readInks = () => {
      const s = getComputedStyle(document.documentElement);
      const v = (n: string) => s.getPropertyValue(n).trim();
      inks = {
        ink: v("--foreground"),
        top: v("--tread"),
        under: v("--tread-under"),
        dim: v("--tread-dim"),
        far: v("--tread-far"),
      };
      dirty = true;
    };

    const face = (el: HTMLElement | null) => {
      if (el === land) return;
      land = el;
      met = 0;
      if (!el || !newel) return;
      const b = el.getBoundingClientRect();
      const y = (b.bottom + window.scrollY - top - 4) / PX;
      const i = Math.round((y - goal.base) / RISE);
      goal.base += y - (i * RISE + goal.base);
      const right = b.left + b.width / 2 + window.scrollX > goal.cx;
      // a hair towards us, so the step that meets the floor is always a near one
      let turn = (right ? 0.07 : Math.PI - 0.07) - STEP / 2 - (i * STEP + goal.rot);
      turn = ((((turn + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      goal.rot += turn;
    };

    /** With no pointer on anything, the landing nearest the middle of the screen gets the stairs. */
    const nearest = () => {
      if (hover?.isConnected) return face(hover);
      let best: HTMLElement | null = null;
      let d = window.innerHeight * 0.42;
      for (const el of document.querySelectorAll<HTMLElement>("[data-land]")) {
        const k = Math.abs(el.getBoundingClientRect().bottom - window.innerHeight * 0.45);
        if (k < d) {
          d = k;
          best = el;
        }
      }
      if (best) face(best);
    };

    const measure = () => {
      newel = [...document.querySelectorAll<HTMLElement>("[data-newel]")].find((e) => e.offsetWidth > 0) ?? null;
      canvas.style.display = newel ? "block" : "none";
      if (!newel) return;
      const b = newel.getBoundingClientRect();
      top = Math.round(b.top + window.scrollY);
      const h = Math.min(9000, Math.ceil(b.height / PX));
      goal.cx = b.left + b.width / 2 + window.scrollX;
      goal.r = (b.width / 2 / PX) * 0.88; // leave some air before the words
      const w = Math.ceil(Math.max(goal.r, now.r) * 2.3) + 6;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      canvas.style.width = `${w * PX}px`;
      canvas.style.height = `${h * PX}px`;
      canvas.style.top = `${top}px`;
      if (first || still) Object.assign(now, goal);
      first = false;
      land = null;
      dirty = true;
      nearest();
      if (still) Object.assign(now, goal);
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!newel || !inks) return;
      const off = goal.rot - now.rot;
      const slide = Math.abs(goal.cx - now.cx) + Math.abs(goal.r - now.r) + Math.abs(goal.base - now.base);
      if (still) Object.assign(now, goal);
      else if (Math.abs(off) > 0.0015 || Math.abs(spin) > 0.0008 || slide > 0.05) {
        // a heavy thing on a spring: slow to start, overshoots a touch, settles
        spin = spin * 0.86 + off * 0.026;
        now.rot += spin;
        for (const k of ["cx", "r", "base"] as const) now[k] += (goal[k] - now[k]) * 0.09;
        dirty = true;
      }
      // the last bit of floor slides out when a step lines up with a landing
      const close = land?.isConnected ? Math.max(0, 1 - Math.abs(off) * 5 - Math.abs(goal.cx - now.cx) / 40) : 0;
      met += ((close > 0.6 ? 1 : 0) - met) * (still ? 1 : 0.2);
      const br = bridge.current;
      if (br) {
        if (land?.isConnected && met > 0.02) {
          const b = land.getBoundingClientRect();
          const right = b.left + b.width / 2 > goal.cx;
          const edge = right ? b.left : b.right;
          const pole = goal.cx + (right ? 6 : -6);
          br.style.display = "block";
          br.style.width = `${Math.abs(edge - pole)}px`;
          br.style.transformOrigin = right ? "right" : "left";
          br.style.transform = `translate(${Math.min(edge, pole)}px, ${b.bottom + window.scrollY - 4}px) scaleX(${Math.round(met * 12) / 12})`;
        } else br.style.display = "none";
      }
      if (!dirty) return;
      dirty = false;
      canvas.style.left = `${Math.round(now.cx - (canvas.width * PX) / 2)}px`;
      const y0 = (window.scrollY - top) / PX;
      const vh = window.innerHeight / PX;
      drawStair(c, {
        cx: Math.round(canvas.width / 2),
        r: now.r,
        base: now.base,
        rot: now.rot,
        eye: y0 + vh * 0.48,
        from: y0 - 40,
        to: y0 + vh + 40,
        inks,
      });
    };

    const scroll = () => {
      if (!still) goal.rot += (window.scrollY - lastY) * 0.0016;
      lastY = window.scrollY;
      dirty = true;
      land = null;
      nearest();
    };
    const over = (e: Event) => {
      const el = (e.target as Element).closest?.<HTMLElement>("[data-land]") ?? null;
      if (!el || el === hover) return;
      hover = el;
      face(el);
    };
    const leave = (e: PointerEvent) => {
      if ((e.target as Element).closest?.("[data-land]")) hover = null;
    };

    // spin it by hand
    let grab: { x: number; at: number } | null = null;
    const down = (e: PointerEvent) => {
      grab = { x: e.clientX, at: goal.rot };
      canvas.setPointerCapture(e.pointerId);
    };
    const drag = (e: PointerEvent) => {
      if (!grab) return;
      land = null;
      goal.rot = grab.at - (e.clientX - grab.x) / 60;
    };
    const up = (e: PointerEvent) => {
      if (grab && !still) goal.rot -= e.movementX / 12;
      grab = null;
    };

    poke.current = () => {
      hover = null;
      if (!still && !first) goal.rot += Math.PI * 1.5;
      requestAnimationFrame(measure);
    };
    readInks();
    measure();
    raf = requestAnimationFrame(frame);
    const size = new ResizeObserver(measure);
    size.observe(document.body);
    const theme = new MutationObserver(readInks);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", measure);
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", leave);
    document.addEventListener("focusin", over);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", drag);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      theme.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", measure);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("focusin", over);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <>
      <canvas ref={cv} className="tower" aria-hidden="true" />
      <div ref={bridge} className="tower-bridge" aria-hidden="true" />
    </>
  );
}

export function Owl() {
  const root = useRef<HTMLButtonElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const life = useRef<OwlLife | null>(null);
  useEffect(() => {
    const l = new OwlLife(root.current!, cv.current!, calm());
    life.current = l;
    return () => l.stop();
  }, []);
  return (
    <button ref={root} type="button" className="owl" aria-label="Give the owl a treat" onClick={() => life.current?.treat()}>
      <canvas ref={cv} width={OW} height={OH} style={{ width: OW * PX, height: OH * PX }} />
      <span className="owl-hit" />
    </button>
  );
}

export const useOwlMind = () => useSyncExternalStore(owlMind.subscribe, owlMind.get, owlMind.server);

export function OwlSays() {
  const { says } = useOwlMind();
  return <p role="status">{says}</p>;
}
