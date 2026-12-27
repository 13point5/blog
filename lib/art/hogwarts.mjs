// Deterministic, standalone drawing. Export the paths from the repository root:
// node --input-type=module -e 'import { hogwarts } from "./lib/art/hogwarts.mjs"; console.log(JSON.stringify(hogwarts()))'
const row = (count, draw) => Array.from({ length: count }, (_, i) => draw(i));

function turret(x, y, w, h, base) {
  return [
    `M${x-w} ${y} Q${x-2} ${y-h*.66} ${x} ${y-h} Q${x+3} ${y-h*.58} ${x+w} ${y} q${-w} -3 ${-2*w} 0Z`,
    `M${x-w+2} ${y} V${base} M${x+w-2} ${y} V${base}`,
    ...(base - y > 16 ? [`M${x} ${y+8} v7`] : []),
  ];
}

function lancet(x, y, h) {
  return `M${x} ${y} v-${h-7} l4 -7 4 7 v${h-7}`;
}

function pine(x, y, h) {
  const side = direction => row(5, i => {
    const dx = direction * h * (.085 + i * .032);
    const dy = y + h * (.28 + i * .18);
    return [[x+dx, dy], [x+dx*.4, dy-h*.036]];
  }).flat();
  const outline = [...side(-1), ...side(1).reverse()];
  const points = outline.map(([a,b]) => `${a.toFixed(1)} ${b.toFixed(1)}`);
  return `M${x} ${y} L${points.join(" ")}Z`;
}

export function hogwarts() {
  const strokes = [
    // The Great Hall with a pitched roof and gothic windows.
    "M183 174 V122 L200 91 L218 123 V169 M201 91 L294 88 L309 119 L218 123",
    "M182 124 L217 124 M220 127 L308 123 M308 120 V137",
    lancet(196, 159, 27),
    ...row(5, i => lancet(225 + 14*i, 161-i, 26)),
    ...row(4, i => `M${240+i*16} ${111-i} v-6 l3 -4 3 4 v6Z`),
    ...turret(178, 121, 7, 29, 176),
    ...turret(221, 83, 7, 35, 90),
    // Grand Staircase tower, with a smaller turret set into the cone.
    "M292 91 Q311 60 324 13 Q336 60 357 91 Q324 85 292 91Z",
    "M353 91 L352 151 M302 96 Q325 92 352 96",
    "M324 13 V6 M312 107 v8 M325 105 v9 M338 107 v8",
    "M319 132 v9 M332 131 v9",
    ...turret(286, 71, 7, 37, 88),
    ...turret(270, 70, 7, 29, 88),
    // Forecourt, bridge and the towers on the far crag.
    ...turret(302, 148, 9, 25, 165),
    ...turret(388, 143, 12, 32, 166),
    "M309 151 H378 M309 165 L378 166",
    ...row(7, i => `M${315+9*i} 156 v4`),
    "M353 132 L362 123 L373 134 V150 M354 135 H372",
    "M398 153 Q455 152 499 155 M398 158 L499 160",
    ...row(4, i => `M${402+25*i} ${[181,207,216,195][i]} V175 q10 -22 19 0 V${[204,218,202,186][i]}`),
    "M409 152 V121 L423 99 L437 121 V152 M423 99 L457 100 L472 121 H437 M472 121 V153",
    lancet(419, 148, 21), lancet(442, 148, 17), lancet(457, 148, 17),
    ...turret(449, 70, 16, 48, 99),
    "M441 81 V89 M457 81 V89 M435 74 Q450 70 463 74",
    ...turret(479, 100, 10, 40, 154),
    ...turret(506, 139, 9, 32, 180),
    "M513 151 L555 152 L567 166 H514 M567 167 v23 M527 174 v7 M541 174 v7",
    ...turret(573, 159, 8, 27, 193),
    // Moon, birds and cliffs.
    "M553 43 C516 48 535 91 564 71 Q541 68 553 43Z",
    "M105 85 q7 -2 11 5 q4 -8 12 -8 M137 67 q5 0 8 4 q3 -5 8 -5 M603 113 q5 -1 9 4 q4 -6 10 -5",
    "M110 284 L133 252 L149 232 L156 213 L170 207 L179 176 L215 169 L257 170 L279 160 L293 162 L303 165",
    "M222 286 L245 257 L267 227 L275 206 L289 194 L291 183 L318 166 L368 166 L380 173 L396 175 L417 202 L438 213 L448 231",
    "M370 283 L389 259 L408 243 L413 231 L430 222 L463 211 L482 191 L492 188 L507 179 L534 187 L568 189 L590 200 L629 277",
    "M187 236 L208 210 L215 193 L230 185 M231 219 l9 -13 8 -4 M330 183 l-14 20 -6 22 -16 17 M348 223 l10 -23 6 -3 M491 205 l-9 15 -18 16 M526 202 l14 18 4 12",
    // Owl perched above a wooden sign.
    "M42 192 L148 191 L166 206 L149 220 L42 221Z M55 221 V288 M65 221 V288",
    "M85 151 L82 141 L94 146 Q104 142 114 146 L126 141 L123 152 Q129 168 119 173 Q120 190 105 190 Q89 190 89 173 Q79 168 85 151Z",
    "M89 173 Q104 180 119 173 M98 180 l-3 8 M111 180 l3 8 M101 163 l3 4 3 -4",
    ...[95,113].map(x => `M${x-7} 159 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M${x} 158 v3`),
  ];

  // Pine silhouettes taper towards the valley. The bottom edge clips the trunks.
  const trees = [[4,266],[26,211],[46,257],[88,230],[112,249],[150,269],[190,249],
    [218,268],[257,261],[284,249],[306,265],[341,239],[366,263],[403,258],
    [445,248],[469,266],[496,250],[519,232],[553,259],[579,222],[605,242],
    [633,171],[660,211],[691,212],[712,262]];
  const forest = row(55, i => {
    const y = 256 + (i*17)%20;
    return `L${9+i*13} ${y} l4 12 -2 -1 5 ${273-y}`;
  });
  return {
    viewBox: "0 0 720 288",
    strokes,
    silhouettes: [
      ...trees.map(([x,y]) => pine(x, y, 300-y)),
      `M0 288 ${forest.join(" ")} L720 288Z`,
    ],
    sign: { x: 98, y: 212, text: "HOGWARTS" },
  };
}
