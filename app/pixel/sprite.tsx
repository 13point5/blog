const SHEETS = {
  owl: { src: "/pixel/owl.png", w: 24, h: 24, n: 5 },
  fly: { src: "/pixel/owl-fly.png", w: 32, h: 28, n: 3 },
  cat: { src: "/pixel/cat.png", w: 32, h: 26, n: 4 },
  chest: { src: "/pixel/chest.png", w: 28, h: 24, n: 4 },
  items: { src: "/pixel/items.png", w: 14, h: 14, n: 8 },
} as const;

export const ITEM = {
  star: 0,
  gem: 1,
  trap: 2,
  hat: 3,
  scroll: 4,
  coin: 5,
  fake: 6,
  feather: 7,
} as const;

/** One frame of a sprite sheet, scaled by whole numbers so pixels stay square. */
export function Sprite({
  sheet,
  frame = 0,
  scale = 3,
  flip = false,
  className = "",
}: {
  sheet: keyof typeof SHEETS;
  frame?: number;
  scale?: number;
  flip?: boolean;
  className?: string;
}) {
  const s = SHEETS[sheet];
  return (
    <span
      aria-hidden="true"
      className={`sprite ${className}`}
      style={{
        width: s.w * scale,
        height: s.h * scale,
        backgroundImage: `url(${s.src})`,
        backgroundSize: `${s.w * s.n * scale}px ${s.h * scale}px`,
        backgroundPosition: `-${frame * s.w * scale}px 0`,
        transform: flip ? "scaleX(-1)" : undefined,
      }}
    />
  );
}
