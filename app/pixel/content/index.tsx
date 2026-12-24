import type { ReactNode } from "react";
import { ITEM, Sprite } from "../sprite";

const KINDS = {
  tip: { tone: "crystal", label: "Owl's tip" },
  trap: { tone: "ember", label: "It's a trap" },
  key: { tone: "lantern", label: "Key idea" },
  note: { tone: "cloak", label: "Margin note" },
} as const;

export function Callout({
  type = "tip",
  title,
  children,
}: {
  type?: keyof typeof KINDS;
  title?: string;
  children: ReactNode;
}) {
  const k = KINDS[type];
  return (
    <aside
      className="callout px-box"
      style={
        {
          "--edge": `var(--${k.tone})`,
          background: `var(--${k.tone}-soft)`,
        } as React.CSSProperties
      }
    >
      <span className="callout-art">
        {type === "tip" && <Sprite sheet="owl" scale={3} />}
        {type === "trap" && <Sprite sheet="chest" frame={1} scale={3} />}
        {type === "key" && <Sprite sheet="items" frame={ITEM.star} scale={4} />}
        {type === "note" && <Sprite sheet="items" frame={ITEM.feather} scale={4} />}
      </span>
      <div className="min-w-0">
        <p className="font-heading text-lg leading-snug mb-1">{title ?? k.label}</p>
        {children}
      </div>
    </aside>
  );
}

/** A chest that opens to show what is inside. Works without JavaScript. */
export function Secret({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="secret px-box">
      <summary>
        <span className="secret-art">
          <Sprite sheet="chest" frame={0} scale={3} className="when-shut" />
          <Sprite sheet="chest" frame={3} scale={3} className="when-open" />
        </span>
        <span className="font-heading text-lg leading-snug">{label}</span>
      </summary>
      <div className="px-4 pb-2 sm:pl-[6.25rem]">{children}</div>
    </details>
  );
}

export function Rule() {
  return (
    <div className="px-rule" role="separator">
      <Sprite sheet="items" frame={ITEM.star} scale={2} />
    </div>
  );
}

export { BugHunt, CodeSteps, CodeTabs, Terminal } from "./code";
export { Dialogue, QuestLog, Quiz } from "./play";
export { LeanCalculator, PartialScores, StairLearner } from "./figures";
export { Cube } from "../toys/cube";
