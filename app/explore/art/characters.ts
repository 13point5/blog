import { Grid, mix, type Stamp } from "../../pixel/grid.ts";
import { icons } from "../../pixel/icons.ts";
import type { Point } from "../map.ts";

// 19 × 25. Heads and feet are separate so each walk cycle reuses the same hair,
// scarf, and robe. The black ink around the silhouette is exactly one pixel.
const colors = {
  "#": 0x130f23, a: 0x262038, b: 0x392940, c: 0x624058, h: 0x936050,
  s: 0xc96c4d, p: 0xf49d64, f: 0xffc682, P: 0xffe4a3,
  r: 0x922d41, R: 0xd74338, O: 0xff7550, Y: 0xffca64,
  n: 0x24335c, t: 0x26578b, l: 0x428ebe, L: 0x7cdcea,
  u: 0x59384c, m: 0x994c3e, M: 0xeb974c, W: 0xfff4cc,
};
const front = [
  ".......##..##......",
  "....###bb##ab#.....",
  "...#bcchcbbbb###...",
  "..#bchhcbcbbaabb#..",
  "..#cccbbaaaabaab#..",
  ".#bcbbaabcaabaaa#..",
  ".#bbbabbbaabaaaab#.",
  ".#ab#ab#aaaas#aaa#.",
  "..#a#ss#asssf#pa#..",
  ".#pspfpf#pfffpssp#.",
  ".#sfpf##fff##pfps#.",
  "..#spf##fff##pfs#..",
  "...#sppffffffff#...",
  "....##spppppp##....",
];
const side = [
  "......##..##.......",
  "....##ba##ab###....",
  "...#bcbbbbcbbcb#...",
  "..#bccccbbcbbbab#..",
  ".#bcbbcbbbbbaaaa#..",
  ".#bbaabaabbaaaab#..",
  ".#babbbaaabaaaba#..",
  ".#aabaabbabaa#aaa#.",
  ".#aaabaabb#ss#pa#..",
  "..#aabaa#pspffps#..",
  "..#aaaab#fpff##p#..",
  "...#a#aa#pspf##ff#.",
  "....#a#a#spffffff#.",
  ".....###spppppp##..",
];
const back = [
  ".....##..##........",
  "....#ba##bb###.....",
  "...#bcbcchhccb##...",
  "..#bbcbcccbccbbb#..",
  "..#bcbbbbbcbbbcc#..",
  ".#bbbabbabbbbabb#..",
  ".#bbaaabaabaaabbb#.",
  ".#aabaabbaabbaaaa#.",
  "..#aaabaaaaaaaba#..",
  ".#paabbaaabbbaasp#.",
  ".#saaaaaabaaaaaps#.",
  "..#pa#abaaa#a#as#..",
  "...##s#a#a#a#ss#...",
  ".....###sssss##....",
];
const bodies = [
  [
    "..##rrRRROOOOR##...",
    ".#RO#OrRRRRrRrr#...",
    ".#YrR#rrrrr###n#...",
    ".#r##L#Y#f#ll#tl#..",
    "..##lt#t#Y#lt#nt#..",
    "..#fp#uMMYMMu#pf#..",
    "...##nllt#ttnn##...",
    "..#aalttn#ntttaa#..",
    "..###############..",
  ],[
    "...##rRRROOOR##....",
    "..#RR#OrRRRRRrR#...",
    ".#YrR##rrrrrr##....",
    ".#r##nnt#Llt#Y#....",
    "..##nnt#ltln#tl#...",
    "..#nntt#ntt#MM#....",
    "..#aatt#pff#ttn#...",
    ".#aaattt###ttnn#...",
    ".###############...",
  ],[
    "...##rROOOORRr##...",
    "...#RRRRRRRRRRR#...",
    "..#tY#rrrrrrr#Yt#..",
    "..#ln#tnnnn##tnl#..",
    "..#t#llttnn#RO#t#..",
    "..#pnltnttn#rY#p#..",
    "...#nttnntnn#Rr#...",
    "..#aattntnntn##a#..",
    "..###############..",
  ]
];
const boots = [
  [".....#um#.#um#.....","....#mMu#.#uMm#....","....#####.#####...."],
  [".....#uu#.#uMm#....","....#mMu#.#####....","....#####.........."],
  ["....#mMu#.#uu#.....","....#####.#uMm#....","..........#####...."]
];

export function student(view: number, stride = 0, blink = false): Stamp {
  const head = [front, side, back][view];
  const eyes = blink && view === 0 ? head.map((row, y) =>
    y === 10 ? row.replaceAll("##", "ff") : row
  ) : head;
  return { rows: [...eyes, ...bodies[view], ...boots[stride]], colors };
}

export function drawPlayer(g: Grid, pos: Point, facing: Point, stride: number, time: number, casting: boolean) {
  const x = Math.round(pos.x / 4), feet = Math.round(pos.y / 4);
  const left = facing.x < 0;
  const direction = left ? -1 : 1;
  const frame = stride ? [1, 0, 2, 0][Math.floor(stride * 12) % 4] : 0;
  const y = feet - Number(!!frame);
  const view = facing.x ? 1 : facing.y < 0 ? 2 : 0;
  g.oval(x, feet, 9, 2, mix(g.at(x, feet), 0x160f26, .62));
  g.stamp(x - 9, y - 25, student(view, frame, time % 4.6 > 4.42), left);
  const hand = x + direction * (view === 1 ? 2 : 6);
  const tip = x + direction * (casting ? 16 : 12);
  const end = y - (casting ? 16 : 12);
  for (const dy of [-1, 1]) g.line(hand, y - 6 + dy, tip, end + dy, colors["#"]);
  g.line(hand, y - 6, tip, end, 0xdda566);
  g.rect(hand - 1, y - 7, 3, 2, 0xffb474);
  g.dot(hand, y - 6, 0xef9561);
  if (casting || Math.sin(time * 3) > .83) {
    g.light(tip, end, 6, 0xffcc5a, .75);
    g.rect(tip - 1, end, 3, 1, 0xffd678);
    g.rect(tip, end - 1, 1, 3, 0xfffdc8);
  } else g.dot(tip, end, 0xffe477);
  return {x: tip * 4, y: end * 4};
}

export function pip(g: Grid, time: number) {
  // The pile is a solid object. Walking behind it hides the player's feet.
  g.oval(244, 202, 21, 4, 0x21182f);
  const stack = [
    [230, 196, 29, 0xa04444, 0xff9661],
    [232, 190, 28, 0x2e6672, 0x5bb8a0],
    [228, 184, 27, 0x703452, 0xd86369],
    [231, 178, 26, 0x94402c, 0xee8546]
  ];
  for (const [x,y,w,c,l] of stack) {
    g.rect(x-1, y-1, w+2, 8, 0x130f26);
    g.rect(x, y, w, 6, c);
    g.rect(x, y, w-1, 1, l);
    g.rect(x+1, y+1, 2, 3, l);
    g.rect(x+5, y+1, 1, 4, 0xffc875);
    g.rect(x+9, y+1, w-11, 4, 0x916057);
    g.rect(x+10, y+2, w-12, 3, 0xe6ae74);
    g.rect(x+11, y+2, w-14, 1, 0xffe19c);
  }
  g.rect(246, 192, 3, 9, 0x922742);
  g.rect(246, 192, 2, 7, 0xf34547);
  const y = 158 - (time % 6 > 5.65 ? Math.round(3 * Math.sin((time%6 - 5.65) * 9)) : 0);
  g.stamp(235, y, icons.owl);
  if (time % 4.3 > 4.08) {
    for (const x of [239, 246]) {
      g.rect(x, y+6, 3, 3, 0xfff4ce);
      g.rect(x, y+8, 3, 1, 0x251c2b);
    }
  }
}
