"use client";

import { useEffect, useState } from "react";
import { Sprite } from "./sprite";
import { useCalm } from "./store";

export function Cat() {
  const [mood, setMood] = useState<"sleep" | "peek" | "stretch">("sleep");
  const [breath, setBreath] = useState(0);
  const calm = useCalm();

  useEffect(() => {
    if (calm) return;
    const id = window.setInterval(() => setBreath((b) => 1 - b), 1300);
    return () => window.clearInterval(id);
  }, [calm]);
  useEffect(() => {
    if (mood !== "stretch") return;
    const id = window.setTimeout(() => setMood("sleep"), 2200);
    return () => window.clearTimeout(id);
  }, [mood]);

  return (
    <button
      type="button"
      className="cat"
      aria-label="Wake the cat"
      onMouseEnter={() => mood === "sleep" && setMood("peek")}
      onMouseLeave={() => mood === "peek" && setMood("sleep")}
      onClick={() => setMood("stretch")}
    >
      <Sprite sheet="cat" frame={mood === "stretch" ? 3 : mood === "peek" ? 2 : breath} scale={3} />
    </button>
  );
}
