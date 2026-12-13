import { icons, paths, sizeOf, type IconName } from "../pixel/icons";
import type { Stamp } from "../pixel/grid";

export function Sprite({name, className, size = 32, sprite}: {
  name?: IconName;
  className?: string;
  size?: number;
  sprite?: Stamp;
}) {
  sprite ??= icons[name || "book"];
  const [w, h] = sizeOf(sprite);
  return (
    <svg aria-hidden="true" class={className} width={size} height={size} viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges">
      {paths(sprite).map(({fill, d}) => <path key={fill} fill={fill} d={d}/>)}
    </svg>
  );
}

function mark(path: string, rotation = 0) {
  return ({size = 24}) => (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges">
      <path transform={`rotate(${rotation} 8 8)`} d={path}/>
    </svg>
  );
}

const arrow = "M6 2h2v2H6zM4 4h2v2H4zM2 6h2v1h10v2H4v1H2zM4 10h2v2H4zM6 12h2v2H6z";
export const ArrowLeft = mark(arrow);
export const ArrowRight = mark(arrow,180);
export const ArrowUp = mark(arrow,90);
export const ArrowDown = mark(arrow,-90);
export const RotateCw = mark("M5 1h6v2H5zM3 3h2v2H3zM1 5h2v6H1zM3 11h2v2H3zM5 13h6v2H5zM11 11h2v2h-2zM11 3h2v2h1V3h2v6h-6V7h2V5h-1z");
const speaker = "M1 6h3V4h2V2h2v12H6v-2H4v-2H1z";
export const Volume2 = mark(speaker + "M10 5h1v1h1v4h-1v1h-1zM12 2h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1V4h-1z");
export const VolumeX = mark(speaker + "M10 5h2v2h-2zM14 5h2v2h-2zM12 7h2v2h-2zM10 9h2v2h-2zM14 9h2v2h-2z");
export const Help = mark("M5 1h6v1h2v5h-2v2H9v2H7V8h2V6h2V3H5v2H3V2h2zM7 13h2v2H7z");
export const X = mark("M2 2h2v2H2zM4 4h2v2H4zM6 6h4v4H6zM10 4h2v2h-2zM12 2h2v2h-2zM2 12h2v2H2zM4 10h2v2H4zM10 10h2v2h-2zM12 12h2v2h-2z");
export const Wand = mark("M1 13h2v-2h2V9h2V7h2v2H8v2H6v2H4v2H1zM11 0h1v3h3v1h-3v3h-1V4H8V3h3zM4 2h1v1h1v1H5v1H4V4H3V3h1zM12 9h1v1h1v1h-1v1h-1v-1h-1v-1h1z");
export const Star = mark("M7 1h2v3h1v2h5v2h-2v1h-2v2h1v3h-2v-1H9v-1H7v1H6v1H4v-3h1V9H3V8H1V6h5V4h1z");
export const Moon = mark("M5 1h3v2H6v4h1v2h2v1h4V8h2v3h-1v2h-3v2H5v-1H3v-2H1V5h1V3h3z");
export const Sun = mark("M7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM4 6h2V4h4v2h2v4h-2v2H6v-2H4zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2z");
