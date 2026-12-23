export type EmberId = "library" | "observatory" | "workshop" | "alley" | "forest" | "mountain";
export type MiniId = EmberId | "bridge" | "boss";
export type SkinId = "violet" | "moss" | "crimson" | "frost" | "gold" | "phoenix";

export const EMBERS: EmberId[] = ["library", "observatory", "workshop", "alley", "forest", "mountain"];
/** How many embers open the star seal, so nobody gets stuck on one game. */
export const EMBERS_NEEDED = 4;

export interface Save {
  v: 1;
  room: string;
  met: string[];
  embers: EmberId[];
  stars: Partial<Record<MiniId, number>>;
  bridge: boolean;
  boss: boolean;
  finished: boolean;
  dust: string[];
  bonus: number;
  spent: number;
  skins: SkinId[];
  skin: SkinId;
  cat: boolean;
  read: string[];
  seenPosts: string[];
  muted: boolean;
}

const KEY = "lanternwick-save";

export const freshSave = (): Save => ({
  v: 1,
  room: "courtyard",
  met: [],
  embers: [],
  stars: {},
  bridge: false,
  boss: false,
  finished: false,
  dust: [],
  bonus: 0,
  spent: 0,
  skins: ["violet"],
  skin: "violet",
  cat: false,
  read: [],
  seenPosts: [],
  muted: false,
});

export function loadSave(): Save | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return raw?.v === 1 ? { ...freshSave(), ...raw } : null;
  } catch {
    return null;
  }
}

export function storeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private browsing: the game still works, it just forgets.
  }
}

/** Stardust in the wizard's pocket right now. */
export const purse = (s: Save) => s.dust.length + s.bonus - s.spent;
