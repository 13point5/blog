"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { PostCard } from "@/app/blog/utils";
import { Reactor } from "./toys/reactor";

const Piano = dynamic(() => import("./toys/piano").then((m) => m.Piano));
const Cube = dynamic(() => import("./toys/cube").then((m) => m.Cube));
const Wand = dynamic(() => import("./toys/wand").then((m) => m.Wand));
const Television = dynamic(() => import("./toys/television").then((m) => m.Television));

const THINGS = [
  { id: "piano", label: "Piano", x: 13, y: 58, w: 16, h: 24 },
  { id: "cube", label: "Cube", x: 39.4, y: 52, w: 5, h: 8 },
  { id: "wand", label: "Wand", x: 47.6, y: 52.5, w: 8, h: 6 },
  { id: "reactor", label: "Reactor", x: 71, y: 41, w: 11, h: 24 },
  { id: "tv", label: "TV", x: 90.5, y: 51, w: 11, h: 18 },
] as const;
type Thing = (typeof THINGS)[number]["id"];

export function Room({ posts }: { posts: PostCard[] }) {
  const [open, setOpen] = useState<Thing | null>(null);
  const [power, setPower] = useState(true);
  const panel = useRef<HTMLDivElement>(null);

  const pick = (id: Thing) => {
    setOpen(open === id ? null : id);
    if (open !== id)
      window.setTimeout(
        () => panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
        120,
      );
  };

  return (
    <section id="room" aria-labelledby="room-title">
      <h2 id="room-title" className="text-3xl mb-1">
        My room in the tower
      </h2>
      <p className="text-foreground-muted mb-5">Everything with a marker above it works. Go on, touch things.</p>
      <div className="room-scene px-box" data-power={power ? "on" : "off"}>
        <Image
          src="/pixel/room-lit.webp"
          alt="A round tower room with a piano, a desk with a puzzle cube and a wand, a glowing ring reactor and an old television"
          width={320}
          height={180}
          unoptimized
        />
        <Image src="/pixel/room-dark.webp" alt="" width={320} height={180} unoptimized />
        {THINGS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="px-hot"
            aria-label={t.label}
            aria-pressed={open === t.id}
            style={{ left: `${t.x}%`, top: `${t.y}%`, width: `${t.w}%`, height: `${t.h}%` }}
            onClick={() => pick(t.id)}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-2 gap-y-1 mt-4" role="group" aria-label="Things in the room">
        {THINGS.map((t) => (
          <button key={t.id} type="button" className="px-btn" aria-pressed={open === t.id} onClick={() => pick(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div ref={panel} className="scroll-mb-6">
        {open && (
          <div className="px-box p-4 sm:p-6 mt-4">
            {open === "piano" && <Piano />}
            {open === "cube" && <Cube />}
            {open === "wand" && <Wand posts={posts} />}
            {open === "reactor" && <Reactor power={power} setPower={setPower} />}
            {open === "tv" && <Television posts={posts} power={power} />}
          </div>
        )}
      </div>
    </section>
  );
}
