"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleHelp, RotateCw, Volume2, VolumeX, WandSparkles } from "lucide-react";
import { emptyQuest, landmarks, pageCount, rooms, spots, visited, type Quest, type Target } from "./map";
import { World, type View } from "./world";
import { GameCard, type Book, type Card } from "./game-card";

const saveKey = "sriraam.library.v1";
const pad = { ArrowLeft, ArrowUp, ArrowRight, ArrowDown };

const melodies = {
  turn: [330, 440, 554, 660, 880],
  spell: [660, 988, 1318],
  door: [494, 392, 330],
  page: [523, 659, 784, 1047, 1318],
};

function chime(audio: AudioContext | null, name: keyof typeof melodies) {
  if (!audio) return;
  melodies[name].forEach((frequency, i) => {
    const voice = audio.createOscillator();
    const volume = audio.createGain();
    voice.connect(volume).connect(audio.destination);
    voice.frequency.value = frequency;
    const start = audio.currentTime + i * 0.09;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.045, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
    voice.start(start);
    voice.stop(start + 0.62);
  });
}

export function LibraryGame({ books }: { books: Book[] }) {
  const world = useRef<World | null>(null);
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);
  const [card, setCard] = useState<Card>();
  const [view, setView] = useState<View>({room: "library", wing: "cellar", busy: false});
  const [quest, setQuest] = useState<Quest>(emptyQuest);
  const { room, nearby, wing, busy } = view;

  function save(changes: Partial<Quest>) {
    const next = { ...quest, ...changes };
    if (pageCount(next) > pageCount(quest) || next.bound !== quest.bound) {
      chime(audio.current, "page");
    }
    setQuest(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
    } catch {
      // Gameplay also works in private browsing without storage.
    }
  }

  const inspect = useEffectEvent((target: Target) => {
    if (target === "crystal" || target === "flower") save({ [target]: true });
    if (target === "pip" && pageCount(quest) === 3) save({ bound: true });
    setCard(target);
  });

  useEffect(() => {
    if (!scene.current || !canvas.current) return;
    const game = new World(scene.current, canvas.current, {
      view: setView,
      inspect: (target) => inspect(target),
      sound: (name) => chime(audio.current, name),
    });
    world.current = game;
    const restored = requestAnimationFrame(() => {
      try {
        const stored = localStorage.getItem(saveKey);
        if (stored) setQuest({ ...emptyQuest, ...JSON.parse(stored) });
      } catch {
        // A damaged or unavailable save starts a fresh game.
      }
    });
    return () => {
      game.destroy();
      cancelAnimationFrame(restored);
      audio.current?.close();
    };
  }, []);

  useEffect(() => {
    world.current?.pause(!!card);
  }, [card]);

  function toggleSound() {
    if (audio.current) {
      audio.current.close();
      audio.current = null;
    } else {
      audio.current = new AudioContext();
      chime(audio.current, "spell");
    }
    setSound(!!audio.current);
  }

  function goTo(id: Target) {
    setCard(undefined);
    world.current?.pause(false);
    world.current?.visit(id);
  }

  const action = nearby === "stairs" ? `Climb to ${rooms[wing]}` : nearby && spots[nearby].label;
  const progress = pageCount(quest);

  return (
    <section className="game" aria-label="The Wandering Library">
      <div className="playfield">
        <div
          ref={scene}
          className={`scene ${room}`}
          role="group"
          aria-label={rooms[room]}
        >
          <canvas
            width="1536"
            height="1024"
            ref={canvas}
            aria-hidden
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              world.current?.walk({
                x: (event.clientX - rect.x) / rect.width * 1536,
                y: (event.clientY - rect.y) / rect.height * 1024,
              });
            }}
          />
          {room === "library" && (
            <div className="library-owl" aria-hidden>
              <Image src="/art/owl.webp" alt="" width={87} height={84} unoptimized />
              <Image src="/art/books.webp" alt="" width={100} height={88} unoptimized />
            </div>
          )}
          {landmarks[room].map((target) => {
            const spot = spots[target];
            return (
              <button
                key={target}
                aria-label={spot.label}
                data-object={target}
                data-visited={visited(target, quest)}
                data-near={target === nearby}
                className="landmark"
                style={{left: spot.x, top: spot.y}}
                onClick={() => goTo(target)}
                disabled={busy}
              >
                <span className="marker" aria-hidden>
                  {target === "stairs" ? <RotateCw /> :
                   target === "return" ? <ArrowDown /> : "✦"}
                </span>
                <span className="landmark-name" aria-hidden>{spot.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <header className="game-header">
        <Link href="/" className="game-button exit" aria-label="Exit to home">
          <ArrowLeft size={18} /> <span>Exit</span>
        </Link>
        <h1 aria-live="polite">{rooms[room]}</h1>
        <button type="button" className="game-button" onClick={toggleSound}
          aria-label={sound ? "Mute sound" : "Enable sound"}>
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
        <button type="button" className="game-button" onClick={() => setCard("help")} aria-label="How to play">
          <CircleHelp size={19} />
        </button>
      </header>

      <button
        type="button"
        className={`game-button journal ${progress === 3 && !quest.bound ? "complete" : ""}`}
        onClick={() => setCard("journal")}
        aria-label={quest.bound ? "Library card" : `Pages ${progress}/3, open journal`}
      >
        <Image src="/art/journal.webp" alt="" width={33} height={33} unoptimized />
        {quest.bound ? "Library card" : <>Pages {progress}/3</>}
      </button>

      <div className="game-controls">
        <div className="direction-pad" aria-label="Walk">
          {Object.entries(pad).map(([key, Icon]) => (
            <button
              key={key}
              className={`game-button ${key}`}
              aria-label={`Move ${key.slice(5).toLowerCase()}`}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                world.current?.hold(key);
              }}
              onLostPointerCapture={() => world.current?.release(key)}
              onClick={(event) => {
                if (event.detail === 0) {
                  world.current?.hold(key);
                  world.current?.release(key);
                }
              }}
            >
              <Icon size={21} />
            </button>
          ))}
        </div>
        <div className="game-actions">
          {action && (
            <button className="game-button interact" disabled={busy} onClick={() => world.current?.act(false)}>
              <kbd>E</kbd> {action}
            </button>
          )}
          <button className="game-button spell" disabled={busy} onClick={() => world.current?.act(true)}>
            <WandSparkles size={20} />
            {nearby === "stairs" ? "Turn stairs" : "Cast"}
            <kbd>Space</kbd>
          </button>
        </div>
        <div className="movement-hint"><kbd>WASD</kbd> or click to move</div>
      </div>

      {card && (
        <GameCard
          card={card}
          quest={quest}
          books={books}
          room={room}
          save={save}
          goTo={goTo}
          close={() => setCard(undefined)}
          open={setCard}
        />
      )}
    </section>
  );
}
