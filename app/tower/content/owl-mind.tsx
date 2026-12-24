"use client";

import { TRICKS, NAMES, owlMind } from "../policy";
import { useOwlMind } from "../tower";

/** What the reader's own owl believes, live. */
export function OwlMind() {
  const { odds, log, treats } = useOwlMind();
  const sorted = [...TRICKS].sort((a, b) => odds[b] - odds[a]);
  return (
    <figure className="fig">
      <figcaption className="font-heading fig-title">What your owl thinks you want</figcaption>
      <table className="scores">
        <thead className="sr-only">
          <tr>
            <th>Trick</th>
            <th>Chance it does this next</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((t) => (
            <tr key={t}>
              <th scope="row">{NAMES[t]}</th>
              <td>
                <span className="scores-bar" style={{ width: `${odds[t] * 80}%` }} />
                <span className="tabular-nums">{Math.round(odds[t] * 100)}%</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="!mb-0 mt-4 text-sm text-foreground-muted" role="status">
        {treats === 0
          ? "You haven't given it a treat yet, so every trick is as good as any other. It's on this page too. Go on, click it."
          : `You've given it ${treats} ${treats === 1 ? "treat" : "treats"}. The last one was credited to ${NAMES[log[log.length - 1]]}. Was that what you meant?`}
      </p>
      {treats > 0 && (
        <button type="button" className="btn mt-4" onClick={() => owlMind.forget()}>
          Start again with a new owl
        </button>
      )}
    </figure>
  );
}
