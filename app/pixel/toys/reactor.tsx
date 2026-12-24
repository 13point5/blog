"use client";

import { useEffect, useRef, useState } from "react";

const S = 96;

export function Reactor({ power, setPower }: { power: boolean; setPower: (v: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const charge = useRef(power ? 1 : 0);
  const held = useRef(false);
  const live = useRef(power);
  const [level, setLevel] = useState(power ? 100 : 0);

  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    let n = 0;
    const px = (x: number, y: number, col: string, w = 1, h = 1) => {
      c.fillStyle = col;
      c.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const id = window.setInterval(() => {
      n++;
      if (!live.current) {
        charge.current = Math.max(0, Math.min(1, charge.current + (held.current ? 0.045 : -0.02)));
        if (charge.current >= 1) {
          live.current = true;
          held.current = false;
          setPower(true);
        }
      }
      const q = charge.current;
      setLevel(Math.round(q * 100));
      c.clearRect(0, 0, S, S);
      const m = S / 2 - 0.5;
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const dx = x - m;
          const dy = y - m;
          const d = Math.hypot(dx, dy);
          if (d > 47) continue;
          const a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1.25) % 1;
          const seg = (a * 10) % 1;
          const lit = a < q || q >= 1;
          if (d > 43) px(x, y, d > 45 ? "#2b2119" : dy < 0 ? "#c79a52" : "#8a6231");
          else if (d > 38) px(x, y, "#1b2730");
          else if (d > 26) {
            const gap = seg < 0.12 || seg > 0.88;
            if (gap) px(x, y, "#7b5a30");
            else {
              const pulse = live.current ? (n / 5 + a * 10) % 3 < 1 : false;
              px(x, y, lit ? (d > 35 || d < 29 ? "#3fb9cf" : pulse ? "#ffffff" : "#b9f6ff") : "#22414d");
            }
          } else if (d > 23) px(x, y, "#1b2730");
          else if (d > 20) px(x, y, dy < 0 ? "#c79a52" : "#8a6231");
          else {
            const core = 6 + q * 13 + (live.current ? Math.sin(n / 4) * 1.5 : 0);
            px(x, y, d < core * 0.45 ? (q > 0.05 ? "#ffffff" : "#49717c") : d < core ? "#7de8f2" : "#143542");
          }
        }
      if (held.current && !live.current)
        for (let i = 0; i < 5; i++) {
          const a = Math.random() * 6.28;
          const d = 20 + Math.random() * 22;
          px(m + Math.cos(a) * d, m + Math.sin(a) * d, "#fff", 2, 1);
        }
    }, 66);
    return () => window.clearInterval(id);
  }, [setPower]);

  const start = () => {
    if (live.current) {
      live.current = false;
      charge.current = 0;
      setPower(false);
      return;
    }
    held.current = true;
    charge.current = Math.min(1, charge.current + 0.06);
  };
  const stop = () => {
    held.current = false;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <canvas ref={ref} width={S} height={S} className="toy-canvas" style={{ width: 192, height: 192 }} aria-hidden="true" />
      <div>
        <h3 className="text-xl mb-1">Reactor</h3>
        <p className="text-foreground-muted mb-3 max-w-[42ch]">
          {power ? "It runs every lamp in the room. Please don't turn it off." : "Well, now it's dark. Hold the button to charge it back up."}
        </p>
        <button
          type="button"
          className="px-btn select-none"
          onPointerDown={start}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
              e.preventDefault();
              start();
            }
          }}
          onKeyUp={stop}
        >
          {power ? "Turn it off" : "Hold to charge"}
        </button>
        <span className="ml-3 tabular-nums text-sm text-foreground-muted">{level}%</span>
      </div>
    </div>
  );
}
