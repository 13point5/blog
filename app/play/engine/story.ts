import type { RoomId } from "./rooms";
import { EMBERS_NEEDED, type EmberId, type MiniId, type Save } from "./save";

export type Portrait = "owl" | "goblin" | "robot" | "stag" | "ghost" | "mimic" | "dragon" | "cat" | "golem" | "bun";

export interface Line {
  who?: string;
  face?: Portrait;
  text: string;
}

export interface Choice {
  label: string;
  act: () => void;
}

const say = (who: string, face: Portrait) => (...text: string[]): Line[] => text.map((t) => ({ who, face, text: t }));

export const quill = say("Professor Quill", "owl");
export const margin = say("Margin", "ghost");
export const cog = say("Cog", "robot");
export const nib = say("Nib", "goblin");
export const alder = say("Alder", "stag");
export const pebble = say("Pebble", "golem");
export const mimic = say("The Mimic", "mimic");
export const cat = say("Cat", "cat");
export const dragon = say("Dragon", "dragon");
export const wisp = say("Forest spirit", "bun");
export const note = (...text: string[]): Line[] => text.map((t) => ({ text: t }));

export interface MiniInfo {
  title: string;
  how: string;
  /** Said by the helper after a loss. */
  tip: string;
  boss?: boolean;
}

export const MINIS: Record<MiniId, MiniInfo> = {
  library: {
    title: "Runaway Books",
    how: "Tap the blue books to catch 10 before time runs out. Red ones bite, and cost you 4 seconds.",
    tip: "Books turn around at the edges. Wait for them there.",
  },
  observatory: {
    title: "Teach the Golem",
    how: "You can't steer Pebble. You can only place crystals. Pebble walks to the nearest reward and never notices traps. Get it to the star.",
    tip: "Pebble always takes the shortest way to the closest reward.",
  },
  workshop: {
    title: "Echo Brew",
    how: "Cog plays a recipe. Tap the ingredients back in the same order.",
    tip: "Hum it. Each ingredient has its own note.",
  },
  alley: {
    title: "Nib's Cauldrons",
    how: "Watch which cauldron hides the ember. Then pick it. It gets faster.",
    tip: "Follow only the one that matters. Ignore the rest.",
  },
  forest: {
    title: "Lily Leap",
    how: "Tap to hop forward. Land on a lily pad or you get wet. The rock in the middle is safe.",
    tip: "Pads slow down at the ends of their swing. Hop then.",
  },
  mountain: {
    title: "Dragon Steps",
    how: "Hold to sneak toward the eggs. When the snoring stops, let go and freeze.",
    tip: "Let go as soon as you see the yellow mark.",
  },
  bridge: {
    title: "Mend the Walkway",
    how: "Each stone slides up and down. Tap when its glowing line meets the others.",
    tip: "Tap a tiny bit early.",
  },
  boss: {
    title: "The Mimic",
    how: "Drag to move. Dodge the grey fake coins. Catch 3 real embers to fire back. Stay out of the red column.",
    tip: "",
    boss: true,
  },
};

export const EMBER_LINES: Record<string, Line[]> = {
  library: margin("Shhh! That was... quietly magnificent.", "An ember was pressed between the pages. It's yours."),
  observatory: pebble("Pebble learn. Pebble go AROUND ouch.", "Ember was in Pebble's tummy. Here."),
  workshop: cog("Recipe match: 100%. Joy subroutine: running.", "Dispensing one (1) ember. Caution: warm."),
  alley: nib("Bah! Nobody beats old Nib's cauldrons!", "Fine, fine. One ember, fair and square."),
  forest: alder("You waited for the moment instead of rushing it.", "Take the ember. The forest remembers patient ones."),
  mountain: note("You lift the ember from between the eggs. The dragon smiles in its sleep."),
};

export interface Quest {
  title: string;
  /** Where the markers lead: [room, spot] pairs. */
  goals: [RoomId, string][];
}

const WHERE: [EmberId, RoomId, string][] = [
  ["library", "library", "margin"],
  ["workshop", "workshop", "cog"],
  ["observatory", "observatory", "pebble"],
  ["alley", "alley", "nib"],
  ["forest", "forest", "alder"],
  ["mountain", "mountain", "eggs"],
];

export function quest(s: Save): Quest {
  if (s.finished) return { title: "The school is lit. Explore, or beat your stars", goals: [] };
  if (!s.met.includes("quill")) return { title: "Talk to Professor Quill", goals: [["courtyard", "quill"]] };
  if (s.boss) return { title: "Bring the light to the phoenix", goals: [["courtyard", "phoenix"]] };
  if (s.bridge) return { title: "Face the Mimic", goals: [["dungeon", "mimic"]] };
  if (s.embers.length >= EMBERS_NEEDED)
    return { title: "Go down through the Star Seal", goals: [["dungeon", "gap"]] };
  return {
    title: `Win back embers: ${s.embers.length} of ${EMBERS_NEEDED}`,
    goals: WHERE.filter(([e]) => !s.embers.includes(e)).map(([, r, p]) => [r, p]),
  };
}
