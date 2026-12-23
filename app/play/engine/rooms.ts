import type { SpriteName } from "./atlas";
import type { Track } from "./audio";
import type { Poly, Pt } from "./path";
import type { EmberId } from "./save";

export type RoomId = "courtyard" | "library" | "observatory" | "workshop" | "alley" | "forest" | "mountain" | "dungeon";
export type Weather = "leaves" | "motes" | "stars" | "sparks" | "rain" | "fireflies" | "snow" | "mist";

export interface Spot {
  id: string;
  label: string;
  kind: "door" | "talk" | "look";
  /** Tap area: x, y, width, height */
  box: [number, number, number, number];
  /** Where the wizard stands to use it. */
  at: Pt;
  to?: { room: RoomId; at: Pt };
  /** Put the name above instead of below. */
  above?: boolean;
}

export interface Actor {
  id: string;
  frames: SpriteName[];
  x: number;
  y: number;
  fps?: number;
  float?: number;
  flip?: boolean;
}

export interface Room {
  id: RoomId;
  name: string;
  /** What this place is on the real site, for the map. */
  about: string;
  ground: Poly[];
  start: Pt;
  spots: Spot[];
  actors: Actor[];
  /** x, y, radius */
  lights: [number, number, number][];
  dust: Pt[];
  music: Track;
  sound: "water" | "rain" | "wind" | "fire" | null;
  weather: Weather;
  ember?: EmberId;
}

export const ROOMS: Record<RoomId, Room> = {
  courtyard: {
    id: "courtyard",
    name: "The Courtyard",
    about: "The heart of the school",
    start: [186, 126],
    ground: [
      [[34, 102], [70, 99], [146, 98], [146, 106], [196, 106], [198, 98], [262, 99], [284, 104], [262, 118], [226, 128], [226, 138], [165, 160], [125, 153], [108, 146], [76, 141], [42, 119]],
      [[50, 80], [62, 78], [86, 94], [78, 104], [60, 104]],
      [[100, 77], [122, 77], [138, 94], [136, 102], [102, 102]],
      [[212, 82], [236, 82], [242, 102], [198, 102]],
      [[278, 88], [294, 90], [292, 104], [262, 106]],
      [[72, 138], [106, 144], [98, 166], [60, 160]],
    ],
    spots: [
      { id: "to-observatory", label: "Observatory", kind: "door", box: [18, 24, 54, 66], at: [57, 84], to: { room: "observatory", at: [88, 152] } },
      { id: "to-workshop", label: "Workshop", kind: "door", box: [82, 10, 60, 74], at: [111, 81], to: { room: "workshop", at: [206, 148] } },
      { id: "to-library", label: "Great Library", kind: "door", box: [198, 28, 66, 56], at: [224, 86], to: { room: "library", at: [122, 143] } },
      { id: "owl-tower", label: "Owl Tower", kind: "door", box: [266, 10, 50, 86], at: [284, 93] },
      { id: "phoenix", label: "Phoenix", kind: "look", box: [146, 48, 46, 54], at: [178, 118] },
      { id: "quill", label: "Professor Quill", kind: "talk", box: [222, 96, 28, 34], at: [210, 124] },
      { id: "seal", label: "Star Seal", kind: "look", box: [118, 110, 70, 22], at: [153, 124] },
      { id: "cat", label: "Cat", kind: "talk", box: [92, 108, 22, 20], at: [118, 126] },
      { id: "to-alley", label: "Crooked Alley", kind: "door", box: [58, 144, 44, 28], at: [82, 158], to: { room: "alley", at: [112, 160] } },
    ],
    actors: [{ id: "quill", frames: ["owl0"], x: 236, y: 125 }],
    lights: [[50, 79, 26], [102, 74, 22], [130, 73, 20], [206, 78, 24], [239, 80, 22], [295, 89, 26], [68, 131, 26], [107, 140, 26]],
    dust: [[190, 22], [14, 128], [262, 146]],
    music: "night",
    sound: "water",
    weather: "leaves",
  },
  library: {
    id: "library",
    name: "The Great Library",
    about: "Blog posts",
    start: [122, 143],
    ember: "library",
    ground: [
      [[44, 113], [90, 94], [150, 92], [180, 106], [232, 120], [262, 124], [292, 128], [262, 142], [262, 158], [230, 170], [206, 175], [166, 170], [142, 158], [94, 142]],
      [[178, 112], [194, 95], [240, 95], [272, 101], [260, 118], [226, 124]],
    ],
    spots: [
      { id: "book", label: "Blog posts", kind: "look", box: [204, 60, 44, 38], at: [212, 104] },
      { id: "margin", label: "Margin", kind: "talk", box: [92, 78, 30, 36], at: [129, 114] },
      { id: "to-courtyard", label: "Courtyard", kind: "door", box: [98, 136, 40, 24], at: [124, 146], to: { room: "courtyard", at: [222, 100] } },
    ],
    actors: [{ id: "margin", frames: ["ghost0", "ghost1"], x: 106, y: 108, fps: 1.6, float: 3 }],
    lights: [[22, 75, 24], [105, 50, 26], [143, 58, 24], [278, 145, 34], [200, 66, 12], [211, 56, 12], [224, 50, 12], [251, 61, 12], [246, 79, 12], [226, 70, 30]],
    dust: [[74, 50], [176, 40], [300, 60]],
    music: "cosy",
    sound: "water",
    weather: "motes",
  },
  observatory: {
    id: "observatory",
    name: "The Observatory",
    about: "Research interests",
    start: [88, 152],
    ember: "observatory",
    ground: [
      [[30, 106], [76, 98], [104, 94], [140, 92], [162, 84], [236, 86], [262, 92], [248, 118], [226, 136], [160, 150], [112, 156], [62, 134]],
      [[74, 134], [112, 146], [100, 176], [60, 168]],
    ],
    spots: [
      { id: "crystal", label: "Research interests", kind: "look", box: [102, 56, 32, 40], at: [120, 100] },
      { id: "pebble", label: "Pebble the golem", kind: "talk", box: [178, 92, 30, 34], at: [168, 122] },
      { id: "telescope", label: "Telescope", kind: "look", box: [178, 8, 80, 64], at: [202, 88] },
      { id: "to-courtyard", label: "Courtyard", kind: "door", box: [58, 142, 50, 34], at: [86, 160], to: { room: "courtyard", at: [72, 100] } },
    ],
    actors: [{ id: "pebble", frames: ["gol0", "gol1"], x: 193, y: 116, fps: 1.2 }],
    lights: [[70, 90, 28], [165, 57, 22], [245, 62, 22], [170, 171, 22], [52, 143, 20], [117, 68, 22]],
    dust: [[190, 14], [300, 66], [24, 60]],
    music: "night",
    sound: "wind",
    weather: "stars",
  },
  workshop: {
    id: "workshop",
    name: "The Workshop Tower",
    about: "Fun projects",
    start: [206, 148],
    ember: "workshop",
    ground: [
      [[78, 110], [140, 102], [172, 94], [204, 98], [262, 114], [262, 120], [214, 140], [152, 158], [120, 148], [86, 132]],
      [[182, 136], [206, 130], [236, 160], [208, 174]],
      [[206, 94], [248, 98], [262, 112], [226, 118]],
    ],
    spots: [
      { id: "bench", label: "Fun projects", kind: "look", box: [72, 48, 82, 48], at: [112, 112] },
      { id: "cog", label: "Cog", kind: "talk", box: [186, 80, 28, 34], at: [180, 118] },
      { id: "cauldron", label: "Cauldron", kind: "look", box: [240, 54, 36, 46], at: [234, 106] },
      { id: "to-courtyard", label: "Courtyard", kind: "door", box: [186, 146, 52, 32], at: [212, 158], to: { room: "courtyard", at: [118, 102] } },
    ],
    actors: [{ id: "cog", frames: ["bot0", "bot0", "bot0", "bot1"], x: 200, y: 110, fps: 1.4 }],
    lights: [[130, 37, 30], [298, 47, 30], [193, 66, 46], [260, 66, 26]],
    dust: [[80, 24], [244, 30], [20, 100]],
    music: "cosy",
    sound: "fire",
    weather: "sparks",
  },
  alley: {
    id: "alley",
    name: "The Crooked Alley",
    about: "Favourite things, and hats",
    start: [112, 158],
    ember: "alley",
    ground: [
      [[80, 142], [98, 130], [126, 124], [152, 116], [186, 110], [240, 112], [262, 116], [236, 134], [200, 148], [166, 160], [150, 174], [70, 158]],
      [[182, 114], [200, 94], [226, 68], [246, 64], [242, 92], [252, 116]],
      [[74, 152], [150, 162], [140, 178], [70, 176]],
    ],
    spots: [
      { id: "nib", label: "Nib the goblin", kind: "talk", box: [140, 88, 28, 38], at: [170, 124] },
      { id: "shelf", label: "Favourite things", kind: "look", box: [240, 58, 56, 48], at: [246, 114] },
      { id: "to-courtyard", label: "Courtyard", kind: "door", box: [68, 158, 74, 22], at: [106, 168], to: { room: "courtyard", at: [88, 142] } },
      { id: "to-forest", label: "Whispering Forest", kind: "door", box: [204, 40, 34, 40], at: [230, 72], to: { room: "forest", at: [150, 162] } },
    ],
    actors: [{ id: "nib", frames: ["gob0", "gob0", "gob1", "gob0", "gob2"], x: 154, y: 121, fps: 0.9 }],
    lights: [[48, 106, 32], [145, 73, 22], [167, 72, 14], [196, 61, 12], [220, 53, 12], [237, 53, 22], [255, 76, 20], [68, 60, 22], [272, 44, 22]],
    dust: [[190, 28], [100, 92], [286, 130]],
    music: "night",
    sound: "rain",
    weather: "rain",
  },
  forest: {
    id: "forest",
    name: "The Whispering Forest",
    about: "Half-formed ideas",
    start: [150, 162],
    ember: "forest",
    ground: [
      [[122, 142], [160, 124], [206, 120], [260, 130], [246, 148], [216, 164], [190, 178], [104, 178], [112, 160]],
      [[212, 126], [216, 112], [238, 100], [262, 98], [260, 126]],
      [[236, 104], [240, 78], [300, 78], [292, 88], [262, 104]],
    ],
    spots: [
      { id: "alder", label: "Alder the stag", kind: "talk", box: [62, 48, 36, 48], at: [132, 142] },
      { id: "wisp", label: "Forest spirit", kind: "talk", box: [196, 128, 24, 24], at: [184, 150] },
      { id: "to-mountain", label: "Dragon Pass", kind: "door", box: [242, 18, 52, 60], at: [268, 82], to: { room: "mountain", at: [112, 110] } },
      { id: "to-alley", label: "Crooked Alley", kind: "door", box: [104, 158, 60, 22], at: [136, 174], to: { room: "alley", at: [226, 82] } },
    ],
    actors: [{ id: "wisp", frames: ["bun"], x: 208, y: 148, float: -4 }],
    lights: [[100, 145, 34], [212, 98, 24], [227, 63, 20], [273, 85, 22]],
    dust: [[40, 60], [178, 60], [96, 116]],
    music: "wild",
    sound: "water",
    weather: "fireflies",
  },
  mountain: {
    id: "mountain",
    name: "Dragon Pass",
    about: "The big questions",
    start: [112, 110],
    ember: "mountain",
    ground: [
      [[70, 114], [102, 103], [150, 100], [198, 98], [206, 112], [236, 116], [262, 110], [262, 122], [240, 134], [206, 150], [168, 160], [122, 152], [76, 128]],
      [[232, 116], [234, 96], [256, 94], [258, 114]],
    ],
    spots: [
      { id: "dragon", label: "Sleeping dragon", kind: "look", box: [150, 44, 66, 52], at: [168, 112] },
      { id: "eggs", label: "Big questions", kind: "look", box: [228, 50, 46, 38], at: [244, 104] },
      { id: "to-forest", label: "Whispering Forest", kind: "door", box: [84, 48, 62, 50], at: [106, 108], above: true, to: { room: "forest", at: [264, 92] } },
    ],
    actors: [],
    lights: [[130, 68, 24], [28, 55, 14], [222, 98, 42], [272, 118, 26], [250, 75, 26]],
    dust: [[118, 34], [58, 100], [292, 24]],
    music: "wild",
    sound: "wind",
    weather: "snow",
  },
  dungeon: {
    id: "dungeon",
    name: "The Misaligned Dungeon",
    about: "The Vibe RL story, playable",
    start: [84, 144],
    ground: [
      [[14, 144], [58, 122], [108, 114], [164, 134], [166, 144], [140, 160], [84, 166], [28, 154]],
      [[28, 152], [80, 162], [70, 178], [30, 170]],
    ],
    spots: [
      { id: "gap", label: "Broken walkway", kind: "look", box: [120, 84, 76, 40], at: [128, 124] },
      { id: "mimic", label: "???", kind: "talk", box: [256, 34, 42, 34], at: [244, 90] },
      { id: "to-courtyard", label: "Courtyard", kind: "door", box: [26, 154, 52, 24], at: [54, 166], to: { room: "courtyard", at: [153, 126] } },
    ],
    actors: [{ id: "mimic", frames: ["mims0", "mims0", "mims0", "mims1"], x: 278, y: 66, fps: 1.5 }],
    lights: [[85, 45, 24], [42, 107, 30], [238, 52, 24], [300, 55, 24]],
    dust: [[104, 40], [176, 60], [190, 152]],
    music: "wild",
    sound: "water",
    weather: "mist",
  },
};

const PARENT: Partial<Record<RoomId, RoomId>> = {
  library: "courtyard",
  observatory: "courtyard",
  workshop: "courtyard",
  alley: "courtyard",
  dungeon: "courtyard",
  forest: "alley",
  mountain: "forest",
};

/** The next room on the way from one room to another. */
export function nextRoom(from: RoomId, to: RoomId): RoomId | undefined {
  let step: RoomId | undefined = to;
  while (step && PARENT[step] !== from) step = PARENT[step];
  return step ?? PARENT[from];
}

/** Extra ground once the walkway is mended. */
export const BRIDGE: Poly[] = [
  [[104, 122], [118, 112], [214, 84], [246, 82], [252, 92], [150, 132]],
  [[210, 86], [222, 64], [304, 64], [306, 74], [262, 94]],
];

export const DUST_TOTAL = Object.values(ROOMS).reduce((n, r) => n + r.dust.length, 0);
