"use client";

import { useEffect, useState, type CSSProperties } from "react";

// Coordinates are relative to the entire illustrated panorama, including
// the sky cropped off the sides on phones.
export function Castle() {
  const [spell, cast] = useState(0);
  useEffect(() => {
    if (!spell) return;
    const timer = setTimeout(() => cast(0), 3000);
    return () => clearTimeout(timer);
  }, [spell]);

  return (
    <div className="panorama">
      <button
        type="button"
        className="spire"
        aria-label="Cast Starfall from the tallest tower"
        onClick={() => cast((count) => count + 1)}
      />
      {spell > 0 && (
        <div className="starfall" key={spell} aria-hidden>
          {Array.from({ length: 30 }, (_, i) => (
            <span
              key={i}
              style={{
                "--dx": `${(i * 41) % 45 - 26}cqw`,
                "--dy": `${(i * 23) % 68 + 9}cqh`,
                "--delay": `${i * 24}ms`,
                "--size": `${(i % 5) * 4 + 9}px`,
              } as CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  );
}
