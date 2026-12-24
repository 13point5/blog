"use client";

import { useState } from "react";
import { quests } from "../store";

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
    <div className="fig">
      <p className="font-heading fig-title">{question}</p>
      <div className="grid gap-1.5">
        {options.map((o, i) => (
          <button
            key={o.text}
            type="button"
            className="btn !justify-start text-left"
            aria-pressed={pick === i}
            onClick={() => setPick(i)}
          >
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
    <div className="fig quests">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="font-heading fig-title !mb-0">{title}</p>
        <button
          type="button"
          className="btn !text-sm"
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
        <p className="!mb-0 mt-2" role="status">
          All clear. Ship it!
        </p>
      )}
    </div>
  );
}
