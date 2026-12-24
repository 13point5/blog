"use client";

import { useEffect, useRef, useState } from "react";
import { Sprite } from "./sprite";

/** An owl that flies along the top of the page as you read. */
export function ReadingOwl() {
  const [p, setP] = useState(0);
  const [wing, setWing] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const article = document.querySelector("article");
      if (!article) return;
      const end = article.offsetTop + article.offsetHeight - window.innerHeight;
      const v = Math.max(0, Math.min(1, window.scrollY / Math.max(1, end)));
      setP(v);
      if (Math.abs(v - last.current) > 0.004) {
        last.current = v;
        setWing((w) => !w);
      }
    };
    const on = () => {
      raf ||= requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);

  return (
    <div className="reading" aria-hidden="true" data-start={p < 0.01}>
      <div className="reading-bar" style={{ width: `${p * 100}%` }} />
      <div className="reading-owl" style={{ left: `${p * 100}%`, transform: `translateX(-${p * 100}%)` }}>
        {p >= 0.995 ? <Sprite sheet="owl" frame={4} scale={2} /> : <Sprite sheet="fly" frame={wing ? 1 : 0} scale={2} flip />}
      </div>
    </div>
  );
}
