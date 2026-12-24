"use client";

import { useState } from "react";
import { ITEM, Sprite } from "../sprite";
import { quests } from "../store";

const FACES = { owl: ["Owl", 0], robot: ["Robot", 1], mimic: ["Mimic", 2] } as const;

/** A conversation, one line at a time, like talking to someone in a game. */
export function Dialogue({ lines }: { lines: { who: keyof typeof FACES; text: string }[] }) {
  const [i, setI] = useState(0);
  const [name, face] = FACES[lines[i].who];
  const last = i === lines.length - 1;
  return (
    <div className="dialogue px-box">
      <span
        className="px shrink-0"
        aria-hidden="true"
        style={{
          width: 84,
          height: 84,
          backgroundImage: "url(/pixel/faces.png)",
          backgroundSize: "252px 84px",
          backgroundPosition: `${-84 * face}px 0`,
        }}
      />
      <div className="grow min-w-0 flex flex-col">
        <div className="grid" role="status">
          {/* every line is laid out so the box never changes height */}
          {lines.map((l, k) => (
            <p key={k} className="[grid-area:1/1] !mb-0" style={{ visibility: k === i ? "visible" : "hidden" }}>
              <span className="font-heading block">{k === i ? name : FACES[l.who][0]}</span>
              {l.text}
            </p>
          ))}
        </div>
        <button type="button" className="px-btn self-end mt-2" onClick={() => setI(last ? 0 : i + 1)}>
          {last ? "Start over" : "Next"}
        </button>
      </div>
    </div>
  );
}

export function Quiz({
  question,
  options,
}: {
  question: string;
  options: { text: string; right?: boolean; because: string }[];
}) {
  const [pick, setPick] = useState<number | null>(null);
  const chosen = pick === null ? null : options[pick];
  return (
    <div className="quiz px-box p-4 sm:p-5">
      <p className="font-heading text-lg leading-snug !mb-3 flex gap-3 items-center">
        <Sprite sheet="items" frame={ITEM.scroll} scale={3} />
        <span>{question}</span>
      </p>
      <div className="grid gap-1.5">
        {options.map((o, i) => (
          <button
            key={o.text}
            type="button"
            className="px-btn !justify-start text-left"
            aria-pressed={pick === i}
            onClick={() => setPick(i)}
          >
            {pick === i && <Sprite sheet="items" frame={o.right ? ITEM.star : ITEM.trap} scale={2} />}
            {o.text}
          </button>
        ))}
      </div>
      <p className="!mb-0 mt-3" role="status">
        {chosen ? (
          <>
            <strong>{chosen.right ? "Yes. " : "Not quite. "}</strong>
            {chosen.because}
          </>
        ) : (
          <span className="text-foreground-muted">Pick one.</span>
        )}
      </p>
    </div>
  );
}

/** A checklist you can tick off. It remembers, and it can be copied out. */
export function QuestLog({ id, title, items }: { id: string; title: string; items: { name: string; text: string }[] }) {
  const done = quests.use();
  const [copied, setCopied] = useState(false);
  const has = (n: string) => done.includes(`${id}:${n}`);
  const count = items.filter((q) => has(q.name)).length;
  return (
    <div className="quests px-box p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="font-heading text-xl leading-snug !mb-0">{title}</p>
        <button
          type="button"
          className="px-btn !text-sm"
          onClick={() => {
            void navigator.clipboard
              .writeText(items.map((q) => `- [${has(q.name) ? "x" : " "}] ${q.name}: ${q.text}`).join("\n"))
              .then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              });
          }}
        >
          {copied ? "Copied" : "Copy as Markdown"}
        </button>
      </div>
      <div className="quest-bar" role="img" aria-label={`${count} of ${items.length} done`}>
        {items.map((q, i) => (
          <i key={q.name} data-on={i < count} />
        ))}
      </div>
      <ul className="list-none p-0 m-0 mt-2">
        {items.map((q) => (
          <li key={q.name}>
            <label className="flex gap-3 py-2 cursor-pointer">
              <input type="checkbox" checked={has(q.name)} onChange={() => quests.toggle(`${id}:${q.name}`)} />
              <span>
                <strong className="font-semibold">{q.name}.</strong> {q.text}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {count === items.length && (
        <p className="!mb-0 mt-2 flex items-center gap-3" role="status">
          <Sprite sheet="chest" frame={3} scale={2} /> All clear. Ship it!
        </p>
      )}
    </div>
  );
}
