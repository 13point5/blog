import type { Stamp } from "./grid.ts";

// The dots are empty pixels. Shared ink, candlelight, brass and leather give
// these little drawings the same outline and lighting as the library.
const colors = {
  "#": 0x251c2b, b: 0x5d3540, c: 0x975135, d: 0xcc7541, e: 0xf0aa5e,
  f: 0xffde96, w: 0xfff4ce, W: 0xffffff, m: 0xb18872, p: 0xf9bea4,
  r: 0x8f2d39, R: 0xd74436, o: 0xff8653, x: 0x523450,
  n: 0x253250, a: 0x425280, l: 0x8ca5ce, h: 0xc8dcea, i: 0xfffaf2,
  g: 0x1b5257, t: 0x248682, T: 0x58c5a5, s: 0xabefcb,
  u: 0x5b526a, v: 0x9089aa, V: 0xc6bdd2,
};

function stamp(rows: string[]): Stamp {
  return { colors, rows };
}

export const icons = {
  owl: stamp([
    "..##..........##..",
    "..#d##......##d#..",
    "..#cdd######ddc#..",
    "..#cdedcddcdedc#..",
    ".#cdffeeddeeffdc#.",
    ".#dwwwwfeefwwwwd#.",
    "#cfwW##weew##Wwfc#",
    "#cfw###weew###wfc#",
    "#bfw###w##w###wfb#",
    "#bcfwwwfddfwwwfcb#",
    ".#bcfffcddcfffcb#.",
    "..#bbbbccccbbb#...",
    ".#drRRRRooooRRr#..",
    ".#ccrrrrrRRrrbc#..",
    ".#cdbwwwwwwwrbdc#.",
    ".#cbwweffeewwbcc#.",
    ".#bcefffffefcbb#..",
    "..##ccceeeccc##...",
    "...#dfe####efd#...",
    "....###....###....",
  ]),
  book: stamp([
    "....##########..",
    "...#ooRRRRRRor#.",
    "..#odbbRRRrbrb#.",
    ".#bRRedrrrdrrb#.",
    ".#bRrRRfRRRrrb#.",
    ".#bRrrfweRrrrb#.",
    ".#bRrrefeRrrrb#.",
    ".#bRrRRdRRrrrb#.",
    ".#bRebrrrrrerb#.",
    ".#c###########..",
    ".#mwwwwwwwwwm#..",
    ".#bfmffmrrfmmb#.",
    "..######Rr####..",
    "........#r......",
  ]),
  scroll: stamp([
    "..........###...",
    "........##wwe#..",
    "......##fw#ff#..",
    "....##fwfme##...",
    "...#fwwfmmf#....",
    "...#wfmmfffe#...",
    ".##wfffee##fe#..",
    "#wfefffbRorbe#..",
    "#f#wfebRoRRb#...",
    ".##efebRRrr#....",
    "..#efwe#brbR#...",
    "...#fee#Rr#r#...",
    "....###.##.#....",
  ]),
  potion: stamp([
    ".....#####...T..",
    ".....#edc#..TsT.",
    "....#hwwwl#..T..",
    ".....#ihv#......",
    "..t..#ihv#......",
    "....#iihhv#.....",
    "...#iwwihhv#....",
    "..#isTssTThv#...",
    "..#sWTTTttTg#...",
    "..#TWttstttg#...",
    "..#Ttttttggg#...",
    "...#tttgggg#....",
    "....#Tggga#.....",
    ".....#####......",
  ]),
  pad: stamp([
    "..####....####..",
    ".#iVVV####VVVi#.",
    ".#ihnhhhhhhohh#.",
    "#ihnnnhhhht#Rhv#",
    "#ihhnhhvah#hhhv#",
    "#hhhhhvvvhhhhvv#",
    "#hvvv######vvvu#",
    "#vvu#......#vuu#",
    ".###........###.",
  ]),
  quill: stamp([
    "..........#####.",
    "........##wii#..",
    ".......#iihh#...",
    "......#ihlh#....",
    ".....#ihla###...",
    ".....#hhahh#....",
    "....#hhall#.....",
    "....#lall#......",
    "....#aa##.......",
    "..##e####.......",
    "...#dww#........",
    "..#hllaa#.......",
    ".#lannnna#......",
    ".#iannnnn#......",
    ".#aannnnn#......",
    "..#######.......",
  ]),
  lantern: stamp([
    ".....###.....",
    "....#e.c#....",
    "....#b.b#....",
    "...##ddd##...",
    "..#edddccb#..",
    ".###########.",
    "..#cfeeffc#..",
    "..#cfewfec#..",
    "..#cfewfec#..",
    "..#cfwwwec#..",
    "..#cefwfec#..",
    "..#beeeedb#..",
    ".##bbcccbb##.",
    ".#deeddddcc#.",
    "..#########..",
  ]),
  key: stamp([
    ".........####...",
    "........#fede#..",
    ".......#fe##dc#.",
    ".......#d#..#d#.",
    ".......#ed##ec#.",
    "......#cdffec#..",
    ".....#ed#####...",
    "....#ed#........",
    "...#ed#.........",
    "..#ede#.........",
    ".#ed#dc#........",
    ".#de###.........",
    "..#dc#..........",
    "...##...........",
  ]),
  chest: stamp([
    "...##########...",
    "..#eeeeddeeee#..",
    ".#edbdoooddbde#.",
    ".#dcbdccdcdbcd#.",
    ".#ccbcddddcbcc#.",
    ".#######e######.",
    ".#eddddfffddde#.",
    ".#ccbbc#e#bbcc#.",
    ".#bbcbceecbcbb#.",
    ".#dcbbcbbbcbcd#.",
    "..############..",
  ]),
};

export type IconName = keyof typeof icons;

// Coalesce adjacent pixels. Inline paths work before JS loads and use no
// sprite files. The original color and letter grids are also used by canvas.
export function paths({rows, colors}: Stamp) {
  const runs = new Map<number, string>();
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length;) {
      const color = colors[row[x]];
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      if (color) runs.set(color, (runs.get(color) || "") + `M${x} ${y}h${end-x}v1H${x}Z`);
      x = end;
    }
  }
  return Array.from(runs, ([color, d]) => ({ fill: "#" + color.toString(16).padStart(6, "0"), d }));
}

export function sizeOf(sprite: Stamp) {
  return [Math.max(...sprite.rows.map(row => row.length)), sprite.rows.length];
}
