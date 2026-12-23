"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Post } from "./content";
import { ATLAS } from "./engine/atlas";
import { Game } from "./engine/game";
import { MINIS } from "./engine/story";
import { purse, type MiniId } from "./engine/save";
import { DialogBox, Icon, MiniCard, MiniHudBar, Panels } from "./panels";

/** Games where only the tap (or its left-right position) matters: the whole lower panel is a thumb pad. */
const PADS: Partial<Record<MiniId, string>> = {
  forest: "Tap anywhere",
  bridge: "Tap anywhere",
  mountain: "Hold anywhere",
  boss: "Drag here to move",
};

export default function GameView({ posts }: { posts: Post[] }) {
  const [game] = useState(() => new Game(posts.map((p) => p.slug)));
  const v = useSyncExternalStore(game.subscribe, game.getView);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void game.mount(canvas.current!, labels.current!);
    document.documentElement.classList.add("lw-lock");
    // The site header and footer are still on the page, behind the game.
    const behind = [...document.querySelectorAll<HTMLElement>("body header, body footer")].filter((el) => !el.closest(".lw"));
    behind.forEach((el) => (el.inert = true));
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.documentElement.classList.remove("lw-lock");
      game.destroy();
    };
  }, [game]);

  const playing = v.phase === "play";
  const running = v.mini?.stage === "run";
  const inMini = v.mini && v.mini.stage !== "intro";

  const touch = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button || (e.target as HTMLElement).closest("button")) return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur();
      e.currentTarget.setPointerCapture(e.pointerId);
      game.pointerDown(e.clientX, e.clientY);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => game.pointerMove(e.clientX, e.clientY),
    onPointerUp: () => game.pointerUp(),
    onPointerCancel: () => game.pointerUp(),
  };

  return (
    <div className="lw-root" data-phase={v.phase} data-mini={inMini ? "1" : "0"}>
      <div
        className="lw-stage"
        {...touch}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvas} role="img" aria-label="The game. Every page is also in the Find list." />
        <div ref={labels} className="lw-labels" aria-hidden="true" />
      </div>

      {v.phase === "loading" && <p className="lw-loading">Lighting the lanterns...</p>}

      {v.phase === "title" && !v.panel && (
        <div className="lw-title">
          <h1>Lanternwick</h1>
          <p>Something is eating the lights.</p>
          <button className="lw-btn primary big" onClick={() => game.start()}>
            {v.hasSave ? "Continue" : "Play"}
          </button>
          <button className="lw-btn" onClick={() => game.open("find")}>
            Just looking for something?
          </button>
        </div>
      )}

      {playing && !inMini && (
        <div className="lw-dock">
          <button className="lw-quest" onClick={() => game.open("bag")}>
            <Icon name={v.save.finished ? "star" : "ember"} />
            <span>{v.quest.title}</span>
          </button>
          <nav className="lw-nav" aria-label="Game menu">
            <button className="lw-btn primary" onClick={() => game.open("find")}>
              <Glyph d="M4 1h5v1h2v2h1v5h-1v1h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1h-1v-1H9v1H4v-1H2V9H1V4h1V2h2zm0 2v1H3v5h1v1h5V9h1V4H9V3z" />
              Find
            </button>
            <button className="lw-btn" onClick={() => game.open("map")}>
              <Glyph d="M2 3h4v1h4V3h4v10h-4v1H6v-1H2zm2 2v6h2V5zm4 1v6h1V6zm3-1v6h1V5z" />
              Map
            </button>
            <button className="lw-btn" onClick={() => game.open("bag")}>
              <Icon name="dust" />
              {purse(v.save)}
              <span className="sr-only"> stardust. Open the bag</span>
            </button>
            <button className="lw-btn" onClick={() => game.toggleMute()} aria-pressed={v.save.muted} aria-label="Mute sound">
              <Glyph
                d={
                  v.save.muted
                    ? "M2 6h3V5h1V4h1V3h1v10H7v-1H6v-1H5v-1H2zm8 0h1v1h1v1h1V7h1V6h1v1h-1v1h-1v1h1v1h1v1h-1v-1h-1V9h-1v1h-1v1h-1v-1h1V9h1V8h-1V7h-1z"
                    : "M2 6h3V5h1V4h1V3h1v10H7v-1H6v-1H5v-1H2zm8 0h1v4h-1zm2-2h1v1h1v6h-1v1h-1v-1h1V5h-1z"
                }
              />
            </button>
          </nav>
        </div>
      )}

      {running && v.mini && <MiniHudBar game={game} mini={v.mini} title={MINIS[v.mini.id].title} pad={PADS[v.mini.id]} touch={touch} />}
      {v.mini && v.mini.stage !== "run" && <MiniCard key={v.mini.stage} game={game} mini={v.mini} />}
      {v.dialog && !v.mini && !v.panel && <DialogBox key={v.dialog.key} game={game} dialog={v.dialog} />}
      {v.panel && <Panels key={v.panel} game={game} view={v} panel={v.panel} posts={posts} />}
      {v.toast && (
        <p key={v.toast.key} className="lw-toast" role="status">
          <Icon name={v.toast.icon as keyof typeof ATLAS} />
          {v.toast.text}
        </p>
      )}
    </div>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d={d} fillRule="evenodd" />
    </svg>
  );
}
