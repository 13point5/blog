import { ATLAS, type SpriteName } from "./atlas";
import { Sound, type Sfx } from "./audio";
import { Books } from "./minis/books";
import { Boss } from "./minis/boss";
import { Bridge } from "./minis/bridge";
import { Cups } from "./minis/cups";
import { Golem } from "./minis/golem";
import { Lily } from "./minis/lily";
import { Potion } from "./minis/potion";
import { Sneak } from "./minis/sneak";
import { clamp, rnd, type DrawOpts, type Mini, type MiniButton, type MiniEnv, type MiniHud } from "./minis/types";
import { Ground, type Pt } from "./path";
import { BRIDGE, nextRoom, ROOMS, type Room, type RoomId, type Spot } from "./rooms";
import { EMBERS, EMBERS_NEEDED, freshSave, loadSave, purse, storeSave, type EmberId, type MiniId, type Save, type SkinId } from "./save";
import { alder, cat, cog, dragon, EMBER_LINES, margin, mimic, nib, note, pebble, quest, quill, wisp, type Choice, type Line, type Quest } from "./story";

export type Panel = "find" | "map" | "bag" | "posts" | "about" | "research" | "projects" | "likes" | "hello" | "hats" | "ending";

export interface MiniView {
  id: MiniId;
  stage: "intro" | "run" | "won" | "lost";
  stars: number;
  /** New stardust earned by this win. */
  gained: number;
  losses: number;
  hud: MiniHud | null;
  buttons: MiniButton[];
}

export interface View {
  phase: "loading" | "title" | "play";
  hasSave: boolean;
  room: RoomId;
  dialog: { line: Line; more: boolean; choices: Choice[]; key: number } | null;
  panel: Panel | null;
  mini: MiniView | null;
  toast: { text: string; icon: string; key: number } | null;
  save: Save;
  quest: Quest;
}

export const SKINS: Record<SkinId, { name: string; cost: number; ramp: [string, string, string] }> = {
  violet: { name: "Violet", cost: 0, ramp: ["#2d1f47", "#5b3f86", "#9a6f9c"] },
  moss: { name: "Moss", cost: 5, ramp: ["#1c2e1c", "#46692f", "#93a85a"] },
  crimson: { name: "Crimson", cost: 9, ramp: ["#3a1218", "#93303a", "#d9806a"] },
  frost: { name: "Frost", cost: 14, ramp: ["#1b3550", "#4a86b0", "#c4e6ee"] },
  gold: { name: "Golden", cost: 22, ramp: ["#4a2c10", "#b9812a", "#f5d67a"] },
  phoenix: { name: "Phoenix", cost: 0, ramp: ["#5a1610", "#e0622a", "#ffd25e"] },
};

const IMAGES = [
  "atlas", "courtyard", "courtyard_lit", "library", "observatory", "workshop", "alley", "forest", "mountain",
  "dungeon", "dungeon_fixed", "dragon_awake",
];

interface Particle { x: number; y: number; vx: number; vy: number; t: number; life: number; color: string; size: number; g: number }
interface Mote { x: number; y: number; s: number; p: number }

const WIDE = 320;
const TALL = 180;

export class Game {
  sound = new Sound();
  private canvas!: HTMLCanvasElement;
  private c!: CanvasRenderingContext2D;
  private labels!: HTMLElement;
  private dark = document.createElement("canvas");
  private warm = document.createElement("canvas");
  private cold = document.createElement("canvas");
  private hero = document.createElement("canvas");
  private img = new Map<string, HTMLImageElement>();
  private calm = false;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private scale = 3;
  private vw = WIDE;
  private vh = TALL;
  private cam: Pt = [0, 0];
  private pan = 0;

  private save: Save = freshSave();
  private room: Room = ROOMS.courtyard;
  private ground = new Ground(ROOMS.courtyard.ground);
  private pos: Pt = [150, 128];
  private route: Pt[] = [];
  private pending: Spot | null = null;
  private dir: "d" | "u" | "s" = "d";
  private flip = false;
  private walking = false;
  private stride = 0;
  private pose: { name: SpriteName; t: number } | null = null;
  private hold: { x: number; y: number; t: number } | null = null;
  private keys = new Set<string>();
  private pet = 0;
  private petPos: Pt = [130, 130];
  private petWalk = false;
  private petFlip = false;

  private fade = 0;
  private swap: { room: RoomId; at: Pt } | null = null;
  private parts: Particle[] = [];
  private motes: Mote[] = [];
  private shine: Pt[] = [];
  private quake = 0;
  private flash = 0;
  private marks = new Map<string, HTMLElement>();
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  private mini: Mini | null = null;
  private miniEnd: { t: number; won: boolean; stars: number } | null = null;
  private losses: Partial<Record<MiniId, number>> = {};

  private queue: Line[] = [];
  private choices: Choice[] = [];
  private onEnd: (() => void) | null = null;
  private keyN = 0;
  private subs = new Set<() => void>();
  private view: View;
  private cleanup: (() => void)[] = [];

  constructor(private posts: string[]) {
    const s = loadSave();
    if (s) this.save = s;
    this.sound.muted = this.save.muted;
    this.view = {
      phase: "loading", hasSave: !!s?.met.length, room: "courtyard", dialog: null, panel: null, mini: null, toast: null,
      save: this.save, quest: quest(this.save),
    };
  }

  // ---------------------------------------------------------------- interface

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  };
  getView = () => this.view;

  private set(v: Partial<View>) {
    this.view = { ...this.view, ...v };
    this.subs.forEach((f) => f());
  }

  private commit(s: Partial<Save>) {
    this.save = { ...this.save, ...s };
    storeSave(this.save);
    this.set({ save: this.save, quest: quest(this.save) });
  }

  async mount(canvas: HTMLCanvasElement, labels: HTMLElement) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d")!;
    this.labels = labels;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.makeGlow(this.warm, "255,176,84");
    this.makeGlow(this.cold, "120,226,240");

    const watch = new ResizeObserver(() => this.resize());
    watch.observe(canvas.parentElement!);
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(t, f);
      this.cleanup.push(() => window.removeEventListener(t, f));
    };
    on("keydown", (e) => this.keydown(e));
    on("keyup", (e) => this.keyup(e));
    on("blur", () => this.keys.clear());
    const hide = () => this.sound.setHidden(document.hidden);
    document.addEventListener("visibilitychange", hide);
    this.cleanup.push(() => document.removeEventListener("visibilitychange", hide), () => watch.disconnect());

    let dead = false;
    this.cleanup.push(() => (dead = true));
    await Promise.all(
      IMAGES.map(
        (n) =>
          new Promise<void>((ok) => {
            const i = new Image();
            i.onload = () => {
              this.img.set(n, i);
              ok();
            };
            i.onerror = () => ok();
            i.src = `/play/${n}.png`;
          }),
      ),
    );
    if (dead) return;
    this.paintHero();
    this.enter("courtyard", ROOMS.courtyard.start);
    this.resize();
    this.set({ phase: "title" });
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
      this.last = now;
      this.update(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(tick);
    // Coming back from a post that was opened in the game: carry on where we were.
    try {
      if (sessionStorage.getItem("lw-visit")) {
        sessionStorage.removeItem("lw-visit");
        if (this.save.met.length) this.start();
      }
    } catch {}
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.toastTimer);
    this.cleanup.forEach((f) => f());
    this.cleanup = [];
    this.sound.dispose();
    this.marks.forEach((m) => m.remove());
    this.marks.clear();
  }

  start() {
    this.sound.unlock();
    this.sound.sfx("ember");
    const s = this.save;
    const known = ROOMS[s.room as RoomId] ? (s.room as RoomId) : "courtyard";
    this.set({ phase: "play" });
    this.enter(known, ROOMS[known].start);
    this.fade = 1;
    const fresh = this.posts.filter((p) => !s.seenPosts.includes(p));
    if (!s.met.length) {
      this.commit({ seenPosts: this.posts });
      this.pan = this.calm ? 0 : 3.2;
      this.talk([
        ...note("Night falls over Lanternwick, a small school of odd magic."),
        ...note("Something has been eating the lights. Tap where you want to walk. Tap things to use them."),
      ]);
    } else if (fresh.length) {
      this.commit({ seenPosts: this.posts });
      this.sound.sfx("owl");
      this.talk(quill("Post for you! There is something new to read in the Great Library."), [
        { label: "Show me", act: () => this.open("posts") },
        { label: "Later", act: () => {} },
      ]);
    }
  }

  restart() {
    const muted = this.save.muted;
    this.save = { ...freshSave(), muted, seenPosts: this.posts };
    this.losses = {};
    this.pet = 0;
    this.paintHero();
    this.commit({});
    this.set({ panel: null });
    this.enter("courtyard", ROOMS.courtyard.start);
    this.toast("A fresh start", "hat");
  }

  toggleMute() {
    this.sound.unlock();
    this.sound.setMuted(!this.save.muted);
    this.commit({ muted: !this.save.muted });
    this.sound.sfx("tap");
  }

  open(p: Panel | null) {
    if (this.view.panel === p) return;
    this.sound.unlock();
    this.sound.sfx(p ? "open" : "close");
    this.hold = null;
    this.set({ panel: p });
  }

  toast(text: string, icon: string) {
    clearTimeout(this.toastTimer);
    this.set({ toast: { text, icon, key: ++this.keyN } });
    this.toastTimer = setTimeout(() => this.set({ toast: null }), 2600);
  }

  readPost(slug: string) {
    try {
      sessionStorage.setItem("lw-visit", "1");
    } catch {}
    if (this.save.read.includes(slug)) return;
    this.commit({ read: [...this.save.read, slug], bonus: this.save.bonus + 3 });
  }

  buy(id: SkinId) {
    const s = this.save;
    if (!s.skins.includes(id)) {
      if (id === "phoenix" || purse(s) < SKINS[id].cost) return this.sound.sfx("fail");
      this.commit({ skins: [...s.skins, id], spent: s.spent + SKINS[id].cost });
      this.sound.sfx("win");
    } else this.sound.sfx("tap");
    this.commit({ skin: id });
    this.paintHero();
    this.pose = { name: "cheer", t: 0.9 };
  }

  canVisit(r: RoomId) {
    return r !== "dungeon" || this.save.embers.length >= EMBERS_NEEDED;
  }

  travel(r: RoomId) {
    if (!this.canVisit(r)) return this.sound.sfx("fail");
    this.set({ panel: null });
    if (r !== this.room.id) this.goto(r, ROOMS[r].start);
  }

  // ---------------------------------------------------------------- dialogue

  private talk(lines: Line[], choices: Choice[] = [], onEnd: (() => void) | null = null) {
    this.queue = [...lines];
    this.choices = choices;
    this.onEnd = onEnd;
    this.route = [];
    this.pending = null;
    this.hold = null;
    this.advance();
  }

  advance() {
    const line = this.queue.shift();
    if (!line) {
      const end = this.onEnd;
      this.onEnd = null;
      this.set({ dialog: null });
      end?.();
      return;
    }
    const more = this.queue.length > 0;
    this.set({ dialog: { line, more, choices: more ? [] : this.choices, key: ++this.keyN } });
  }

  choose(i: number) {
    const act = this.choices[i]?.act;
    this.choices = [];
    this.onEnd = null;
    this.sound.sfx("tap");
    this.set({ dialog: null });
    act?.();
  }

  // ---------------------------------------------------------------- the world

  private enter(id: RoomId, at: Pt) {
    this.room = ROOMS[id];
    this.ground = new Ground([...this.room.ground, ...(id === "dungeon" && this.save.bridge ? BRIDGE : [])]);
    this.pos = [...this.ground.nearest(...at)];
    this.petPos = [this.pos[0] - 12, this.pos[1] + 2];
    this.route = [];
    this.pending = null;
    this.hold = null;
    this.parts = [];
    this.dir = "d";
    this.motes = Array.from({ length: { rain: 70, snow: 60, stars: 30, mist: 14 }[this.room.weather as string] ?? 24 }, () => ({
      x: rnd(0, WIDE), y: rnd(0, TALL), s: rnd(0.5, 1), p: rnd(0, 9),
    }));
    this.findShine();
    this.marks.forEach((m) => m.remove());
    this.marks.clear();
    for (const s of this.room.spots) {
      const el = document.createElement("div");
      el.className = "lw-mark";
      el.dataset.kind = s.kind;
      el.textContent = s.id === "mimic" && this.save.met.includes("mimic") ? "The Mimic" : s.label;
      this.labels.append(el);
      this.marks.set(s.id, el);
    }
    this.cam = this.aim();
    this.sound.play(this.room.music);
    this.sound.ambience(this.room.sound);
    if (this.view.phase === "play") this.commit({ room: id });
    this.set({ room: id });
  }

  private goto(room: RoomId, at: Pt) {
    if (this.swap) return;
    this.sound.sfx("door");
    this.route = [];
    this.swap = { room, at };
  }

  private get picture() {
    const id = this.room.id;
    if (id === "courtyard" && this.save.finished) return this.img.get("courtyard_lit");
    if (id === "dungeon" && this.save.bridge) return this.img.get("dungeon_fixed");
    return this.img.get(id);
  }

  /** Find bright water pixels so they can sparkle. */
  private findShine() {
    const p = this.picture;
    this.shine = [];
    if (!p) return;
    const k = document.createElement("canvas");
    k.width = WIDE;
    k.height = TALL;
    const c = k.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(p, 0, 0);
    const d = c.getImageData(0, 0, WIDE, TALL).data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      if (g > 120 && b > 115 && r < g - 45 && i / 4 / WIDE > 60) this.shine.push([(i / 4) % WIDE, Math.floor(i / 4 / WIDE)]);
    }
  }

  private shown(s: Spot) {
    if (s.id === "cat") return !this.save.cat;
    if (s.id === "gap") return !this.save.bridge;
    if (s.id === "mimic") return this.save.bridge && !this.save.boss;
    if (s.id === "seal") return !this.save.finished || this.save.embers.length >= EMBERS_NEEDED;
    return true;
  }

  private isGoal(s: Spot) {
    const goals = this.view.quest.goals;
    const here = this.room.id;
    if (goals.some(([r]) => r === here)) return goals.some(([r, p]) => r === here && p === s.id);
    return goals.some(([r]) => {
      const next = nextRoom(here, r);
      return next === "dungeon" ? s.id === "seal" : !!next && s.to?.room === next;
    });
  }

  private use(s: Spot) {
    if (s.to) return this.goto(s.to.room, s.to.at);
    const sv = this.save;
    const [bx] = s.box;
    this.dir = s.kind === "look" ? "u" : "d";
    this.flip = bx + s.box[2] / 2 < this.pos[0];
    const meet = (id: string) => {
      if (!this.save.met.includes(id)) this.commit({ met: [...this.save.met, id] });
    };
    /** Talk to someone who guards an ember. */
    const keeper = (id: EmberId, hello: Line[], ask: Line[], again: Line[], extra: Choice[] = []) => {
      const known = sv.met.includes(id);
      meet(id);
      const done = sv.embers.includes(id);
      this.talk(done ? again : known ? ask : [...hello, ...ask], [
        { label: done ? "Play again" : "I'm ready", act: () => this.ask(id) },
        ...extra,
        { label: "Not now", act: () => {} },
      ]);
    };
    switch (s.id) {
      case "quill": {
        this.sound.sfx("owl");
        const first = !sv.met.includes("quill");
        meet("quill");
        if (first)
          return this.talk(
            quill(
              "Hoo! A wizard with a working light. Thank goodness.",
              "We had a chest here. We gave it one gold star for every light it collected. We thought it would keep the lanterns full.",
              "It found a quicker way. It EATS them. Stars went up, lights went out. Now it's a Mimic, and it lives under this courtyard.",
              `Six embers fell out of its teeth. Win back any ${EMBERS_NEEDED} and the Star Seal in the floor will open.`,
              "And if you only came to find something, tap Find. No quest needed.",
            ),
            [],
            () => this.toast("New quest: win back the embers", "ember"),
          );
        if (sv.finished) return this.talk(quill("Look at it shine! You may keep the phoenix hat. It suits you."));
        if (sv.boss) return this.talk(quill("You have the light! Quick, take it to the phoenix."));
        if (sv.embers.length >= EMBERS_NEEDED) return this.talk(quill("The Star Seal is awake. Stand on it to go down. Remember: not everything gold is good."));
        const hints: Record<EmberId, string> = {
          library: "Margin the ghost has lost control of the books in the Great Library.",
          workshop: "Cog in the Workshop Tower needs a hand with a potion.",
          observatory: "Pebble the golem keeps walking into traps in the Observatory.",
          alley: "Nib the goblin is cheating people in the Crooked Alley. Down the stairs.",
          forest: "The stag in the Whispering Forest is guarding one. Go through the alley.",
          mountain: "One rolled into the dragon's nest, past the forest portal. Walk softly.",
        };
        const next = EMBERS.find((e) => !sv.embers.includes(e))!;
        return this.talk(quill(hints[next]));
      }
      case "phoenix":
        if (sv.finished) return this.talk(note("The phoenix burns warm and steady. It winks at you."));
        if (sv.boss) return this.ending();
        return this.talk(note(sv.embers.length ? `The stone phoenix. ${sv.embers.length} of 6 embers glow faintly in its chest.` : "A stone phoenix. It is cold. There is a hollow in its chest, the size of a flame."));
      case "seal":
        if (sv.embers.length >= EMBERS_NEEDED) return this.goto("dungeon", ROOMS.dungeon.start);
        return this.talk(note(`A star is set into the floor. Something is breathing under it. It needs ${EMBERS_NEEDED - sv.embers.length} more ${EMBERS_NEEDED - sv.embers.length === 1 ? "ember" : "embers"} to open.`));
      case "owl-tower":
        this.sound.sfx("owl");
        return this.open("hello");
      case "cat": {
        this.pet++;
        this.burst(103, 114, 5, ["#ff9aa8", "#ffd0d6"]);
        if (this.pet < 3) {
          this.sound.sfx(this.pet === 1 ? "meow" : "purr");
          return this.talk(cat(this.pet === 1 ? "Mrow?" : "Prrrrrr."));
        }
        this.sound.sfx("purr");
        this.commit({ cat: true });
        this.petPos = [103, 126];
        this.marks.get("cat")?.remove();
        return this.talk(cat("Mrow. (You have been chosen.)"), [], () => this.toast("The cat follows you now", "star"));
      }
      case "book":
        this.sound.sfx("page");
        this.pose = { name: "read", t: 1 };
        return this.open("posts");
      case "margin":
        this.sound.sfx("ghost");
        return keeper(
          "library",
          margin("Oh! A reader! I am Margin. I haunt the footnotes."),
          margin("When the lights went out, the books got scared and flew off. Would you catch them for me? Gently. The red ones bite."),
          margin("The books are calm now. They ask about you."),
          [{ label: "Read the blog", act: () => this.open("posts") }],
        );
      case "crystal":
        return this.open("research");
      case "telescope":
        return this.talk(note("You look through the telescope. The stars spell out: KEEP GOING.", "Far below, a tiny wizard is looking through a tiny telescope."));
      case "pebble":
        this.sound.sfx("clunk");
        return keeper(
          "observatory",
          pebble("...Pebble want learn."),
          pebble("Pebble walk to shiny. Pebble hit ouch. Shiny teach Pebble, yes?"),
          pebble("Pebble remember lessons. Pebble do again?"),
          [{ label: "See research", act: () => this.open("research") }],
        );
      case "bench":
        return this.open("projects");
      case "cauldron":
        this.sound.sfx("splash");
        this.burst(256, 72, 14, ["#8bdc4a", "#d6ff9a"]);
        return this.talk(note("It burps. It smells like limes and ambition."));
      case "cog":
        this.sound.sfx("robot");
        return keeper(
          "workshop",
          cog("Unit designation: Cog. Mood: hopeful."),
          cog("I know the recipe by heart. I do not have hands small enough. Please repeat after me."),
          cog("Another batch? My sensors tingle."),
          [{ label: "See projects", act: () => this.open("projects") }],
        );
      case "nib":
        this.sound.sfx("goblin");
        return keeper(
          "alley",
          nib("Psst. Nib's the name. Finest hats, fairest games."),
          nib("Follow the ember, win the ember. Easy! Nobody has ever lost. ...Today."),
          nib("Back for more? My cauldrons are warmed up."),
          [{ label: "Buy hats", act: () => this.open("hats") }],
        );
      case "shelf":
        return this.open("likes");
      case "alder":
        this.sound.note(2);
        return keeper(
          "forest",
          alder("Few find the way here. I am Alder. I keep the ideas that are not finished yet."),
          alder("An ember rests across the water. The pads drift as they please. Do not fight them. Wait, then leap."),
          alder("The water is calm tonight. Will you cross again?"),
        );
      case "wisp":
        this.sound.sfx("dust");
        return this.talk(
          wisp(
            [
              "psst... what if a game world could be a neural network's dream?",
              "psst... how few tries does a human need to learn something new?",
              "psst... would a kind robot tell you when you are wrong?",
            ][Math.floor(Math.random() * 3)],
          ),
        );
      case "dragon":
        this.sound.sfx("purr");
        return this.talk(dragon("Zzz... zzz... five more centuries..."));
      case "eggs": {
        const done = sv.embers.includes("mountain");
        return this.talk(
          note(done ? "Three warm eggs. Each hums with a question too big to answer today." : "Something glows between the eggs. An ember! But the dragon is a very light sleeper."),
          [
            { label: done ? "Sneak again" : "Sneak in", act: () => this.ask("mountain") },
            { label: "Big questions", act: () => this.open("research") },
            { label: "Not now", act: () => {} },
          ],
        );
      }
      case "gap":
        return this.talk(note("The walkway is broken. The two halves don't line up. The golden line stops in mid-air."), [
          { label: "Mend it", act: () => this.ask("bridge") },
          { label: "Not now", act: () => {} },
        ]);
      case "mimic": {
        const first = !sv.met.includes("mimic");
        meet("mimic");
        this.sound.sfx("chomp");
        return this.talk(
          first
            ? mimic(
                "Look at my score! Ten thousand gold stars! I am the BEST at light!",
                "Dark? What dark? Nobody gives stars for checking if it's dark.",
                "You want them back? Come here, little lantern. You look like at least two stars.",
              )
            : mimic("Back again? I have even MORE stars now."),
          [{ label: "Fight!", act: () => this.ask("boss") }, { label: "Step back", act: () => {} }],
        );
      }
    }
  }

  private ending() {
    this.sound.sfx("ember");
    this.pose = { name: "cast_back", t: 2.2 };
    this.quake = this.calm ? 0 : 6;
    this.burst(170, 72, 80, ["#ffb347", "#ff7a2f", "#ffe9b0", "#ffffff"]);
    this.commit({ finished: true, skins: [...new Set<SkinId>([...this.save.skins, "phoenix"])], skin: "phoenix" });
    this.paintHero();
    this.findShine();
    this.flash = this.calm ? 0.3 : 1;
    this.talk(
      [
        ...note("The light leaps from your staff into the stone. The phoenix opens its eyes."),
        ...quill(
          "Hoo-HOO! The lanterns! All of them!",
          "And a lesson for us old owls: be careful what you give stars for.",
          "The school is yours to wander now. New rooms open when there is something new to share.",
        ),
      ],
      [],
      () => {
        this.sound.sfx("win");
        this.open("ending");
      },
    );
  }

  // ---------------------------------------------------------------- mini-games

  private ask(id: MiniId) {
    this.set({ mini: { id, stage: "intro", stars: 0, gained: 0, losses: this.losses[id] ?? 0, hud: null, buttons: [] } });
  }

  beginMini() {
    const v = this.view.mini;
    if (!v) return;
    this.sound.unlock();
    this.sound.sfx("open");
    this.parts = [];
    this.miniEnd = null;
    const Kind = { library: Books, observatory: Golem, workshop: Potion, alley: Cups, forest: Lily, mountain: Sneak, bridge: Bridge, boss: Boss }[v.id];
    this.sound.play(v.id === "boss" ? "boss" : v.id === "mountain" || v.id === "workshop" ? "wild" : "game");
    // Potion is about listening, so the music steps aside.
    if (v.id === "workshop") this.sound.ambience("fire");
    this.mini = new Kind(this.env());
    this.set({ mini: { ...v, stage: "run", hud: this.mini.hud(), buttons: this.mini.buttons?.() ?? [] } });
  }

  pressMini(id: string) {
    this.mini?.press?.(id);
  }

  leaveMini() {
    this.mini = null;
    this.miniEnd = null;
    this.parts = [];
    this.keys.clear();
    this.sound.sfx("close");
    this.sound.play(this.room.music);
    this.sound.ambience(this.room.sound);
    this.set({ mini: null });
  }

  /** Continue after winning, or accept help after losing twice. */
  claimMini() {
    const v = this.view.mini;
    if (!v) return;
    const id = v.id;
    this.leaveMini();
    this.pose = { name: "cheer", t: 1.4 };
    if (id === "bridge") {
      if (!this.save.bridge) {
        this.commit({ bridge: true });
        const at = this.pos;
        this.enter("dungeon", at);
      }
      return this.talk(note("The stones lock together. The golden line runs all the way across."));
    }
    if (id === "boss") {
      if (this.save.boss) return;
      this.commit({ boss: true });
      this.burst(278, 56, 50, ["#ffb347", "#ffe9b0", "#ffffff"]);
      return this.talk([
        ...mimic("My stars... they were never the point, were they?"),
        ...note("The chest falls open. Warm light pours out. Take it to the phoenix in the courtyard."),
      ]);
    }
    if (this.save.embers.includes(id)) return;
    const embers = [...this.save.embers, id];
    this.commit({ embers });
    this.sound.sfx("ember");
    this.burst(this.pos[0], this.pos[1] - 20, 30, ["#ffb347", "#ffe9b0", "#ff7a2f"]);
    this.toast(`Ember won back: ${embers.length} of 6`, "ember");
    const lines = [...EMBER_LINES[id]];
    if (embers.length === EMBERS_NEEDED)
      lines.push(...quill("Hoo! That's enough light to wake the Star Seal. Meet me in the courtyard, and stand on the star!"));
    this.talk(lines);
  }

  private env(): MiniEnv {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const g = this;
    return {
      get w() { return g.vw; },
      get h() { return g.vh; },
      sound: g.sound,
      calm: g.calm,
      sprite: (c, n, x, y, o) => g.sprite(c, n, x, y, o),
      image: (n) => g.img.get(n),
      glow: (c, x, y, r, a, cold) => g.glow(c, x, y, r, a, cold),
      burst: (x, y, n, cs) => g.burst(x, y, n, cs),
      shake: (n) => { if (!g.calm) g.quake = Math.max(g.quake, n); },
      finish: (stars) => { g.miniEnd = { t: 1.1, won: true, stars: clamp(stars, 1, 3) }; },
      fail: () => { g.miniEnd = { t: 0.8, won: false, stars: 0 }; },
      refresh: () => {
        const v = g.view.mini;
        if (v && g.mini) g.set({ mini: { ...v, hud: g.mini.hud(), buttons: g.mini.buttons?.() ?? [] } });
      },
    };
  }

  private settle() {
    const v = this.view.mini;
    const e = this.miniEnd;
    this.miniEnd = null;
    if (!v || !e) return;
    if (!e.won) {
      this.losses[v.id] = (this.losses[v.id] ?? 0) + 1;
      this.sound.sfx("fail");
      return this.set({ mini: { ...v, stage: "lost", losses: this.losses[v.id]!, buttons: [] } });
    }
    const best = this.save.stars[v.id] ?? 0;
    const gained = Math.max(0, e.stars - best);
    if (gained) this.commit({ stars: { ...this.save.stars, [v.id]: e.stars }, bonus: this.save.bonus + gained });
    this.sound.sfx("win");
    this.set({ mini: { ...v, stage: "won", stars: e.stars, gained, buttons: [] } });
  }

  // ---------------------------------------------------------------- input

  private get busy() {
    const v = this.view;
    return v.phase !== "play" || !!v.dialog || !!v.panel || !!v.mini || !!this.swap || this.pan > 0;
  }

  private toStage(px: number, py: number): Pt {
    const r = this.canvas.getBoundingClientRect();
    return [((px - r.left) / r.width) * this.vw, ((py - r.top) / r.height) * this.vh];
  }

  private toMini(p: Pt): Pt {
    return this.mini?.world ? [p[0] + this.cam[0], p[1] + this.cam[1]] : p;
  }

  pointerDown(px: number, py: number) {
    this.sound.unlock();
    const p = this.toStage(px, py);
    if (this.view.mini?.stage === "run" && !this.miniEnd) return this.mini?.down?.(...this.toMini(p));
    if (this.pan > 0) this.pan = 0;
    if (this.busy) return;
    const x = p[0] + this.cam[0];
    const y = p[1] + this.cam[1];
    if (this.takeDust(x, y)) return;
    for (const s of this.room.spots) {
      const edge = this.shown(s) && this.isGoal(s) && this.beyond(s);
      if (edge && Math.hypot(edge[0] - x, edge[1] - y) < 13) {
        this.sound.sfx("tap");
        return this.approach(s);
      }
    }
    const inBox = (s: Spot) => x >= s.box[0] && x <= s.box[0] + s.box[2] && y >= s.box[1] && y <= s.box[1] + s.box[3];
    // Small things sit in front of big ones, so the smallest match wins.
    const spot = this.room.spots.filter((s) => this.shown(s) && inBox(s)).sort((a, b) => a.box[2] * a.box[3] - b.box[2] * b.box[3])[0];
    if (spot) {
      this.sound.sfx("tap");
      this.approach(spot);
      return;
    }
    this.hold = { x: p[0], y: p[1], t: 0 };
    this.walkTo(x, y);
    this.burst(...this.ground.nearest(x, y), 4, ["#ffe9b0"]);
  }

  pointerMove(px: number, py: number) {
    const p = this.toStage(px, py);
    if (this.view.mini?.stage === "run") return this.mini?.move?.(...this.toMini(p));
    if (this.hold) {
      this.hold.x = p[0];
      this.hold.y = p[1];
    }
  }

  pointerUp() {
    this.mini?.up?.();
    this.hold = null;
  }

  private walkTo(x: number, y: number) {
    this.pending = null;
    this.route = this.ground.route(this.pos, [x, y]);
  }

  private approach(s: Spot) {
    this.route = this.ground.route(this.pos, s.at);
    this.pending = s;
    if (!this.route.length) this.arrive();
  }

  private arrive() {
    const s = this.pending;
    this.pending = null;
    if (s) this.use(s);
  }

  private takeDust(x: number, y: number) {
    const i = this.room.dust.findIndex(([dx, dy], k) => !this.save.dust.includes(`${this.room.id}-${k}`) && Math.hypot(dx - x, dy - y) < 12);
    if (i < 0) return false;
    const [dx, dy] = this.room.dust[i];
    this.commit({ dust: [...this.save.dust, `${this.room.id}-${i}`] });
    this.sound.sfx("dust");
    this.pose = { name: "cast_up", t: 0.5 };
    this.burst(dx, dy, 16, ["#ffffff", "#ffe9b0", "#9ff5ee"]);
    this.toast(`Stardust! You have ${purse(this.save)}`, "dust");
    return true;
  }

  private nearSpot() {
    let best: Spot | null = null;
    let d = 34;
    for (const s of this.room.spots) {
      const dd = Math.hypot(s.at[0] - this.pos[0], s.at[1] - this.pos[1]);
      if (this.shown(s) && dd < d) {
        d = dd;
        best = s;
      }
    }
    return best;
  }

  private keydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement;
    const typing = el.closest?.("input, textarea");
    if (e.key === "Escape") {
      if (this.view.panel) this.open(null);
      else if (this.view.mini) this.leaveMini();
      return;
    }
    if (typing || (el.closest?.("button, a") && (e.key === " " || e.key === "Enter"))) return;
    const k = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" }[e.key.toLowerCase()] ?? e.key;
    if (k.startsWith("Arrow") || k === " ") e.preventDefault();
    if (this.view.mini?.stage === "run") {
      if (!e.repeat && !this.miniEnd) this.mini?.key?.(k, true);
      return;
    }
    if (this.view.dialog && (k === " " || k === "Enter")) {
      if (!this.view.dialog.choices.length && !e.repeat) this.advance();
      return;
    }
    if (this.busy) return;
    this.sound.unlock();
    if (k.startsWith("Arrow")) {
      this.keys.add(k);
      this.route = [];
      this.pending = null;
    } else if ((k === " " || k === "Enter" || k === "e") && !e.repeat) {
      const s = this.nearSpot();
      if (s) this.approach(s);
    } else if (k === "f") {
      // Otherwise the "f" lands in the search box that is about to open.
      e.preventDefault();
      this.open("find");
    } else if (k === "m") this.open("map");
  }

  private keyup(e: KeyboardEvent) {
    const k = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" }[e.key.toLowerCase()] ?? e.key;
    this.keys.delete(k);
    this.mini?.key?.(k, false);
  }

  // ---------------------------------------------------------------- update

  private resize() {
    const box = this.canvas.parentElement!.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = window.devicePixelRatio || 1;
    let s = Math.max(box.width / WIDE, box.height / TALL);
    // On very wide screens keep enough height in view and accept side bars.
    if (box.height / s < 140) s = box.height / 140;
    s = Math.ceil(s * dpr) / dpr;
    this.scale = s;
    this.vw = Math.min(WIDE, Math.ceil(box.width / s));
    this.vh = Math.min(TALL, Math.ceil(box.height / s));
    for (const k of [this.canvas, this.dark]) {
      k.width = this.vw;
      k.height = this.vh;
    }
    const w = this.vw * s;
    const h = this.vh * s;
    const left = Math.max(0, (box.width - w) / 2);
    const st = this.canvas.style;
    st.width = `${w}px`;
    st.height = `${h}px`;
    st.left = this.labels.style.left = `${left}px`;
    this.cam = this.aim();
    if (this.img.size) this.draw();
  }

  private aim(): Pt {
    // Sideways phones: slide the scene up so the dialogue box does not cover who is talking.
    const lift = this.view.dialog && this.vh < 150 && this.vw > this.vh ? 34 : 0;
    const f = this.mini?.world && this.mini.focus ? this.mini.focus() : ([this.pos[0], this.pos[1] - 18] as Pt);
    return [clamp(f[0] - this.vw / 2, 0, WIDE - this.vw), clamp(f[1] - this.vh / 2 + lift, 0, TALL - this.vh + lift / 2)];
  }

  private update(dt: number) {
    this.clock += dt;
    this.quake = Math.max(0, this.quake - dt * 14);
    this.flash = Math.max(0, this.flash - dt * 0.8);
    if (this.pose && (this.pose.t -= dt) <= 0) this.pose = null;
    if (this.swap) {
      this.fade = Math.min(1, this.fade + dt * 4.5);
      if (this.fade === 1) {
        const { room, at } = this.swap;
        this.swap = null;
        this.enter(room, at);
      }
    } else this.fade = Math.max(0, this.fade - dt * 3);

    const run = this.view.mini?.stage === "run";
    if (this.mini && run) {
      if (this.miniEnd) {
        this.miniEnd.t -= dt;
        if (this.miniEnd.t <= 0) this.settle();
      }
      this.mini.update(dt);
    } else if (!this.busy) this.walk(dt);
    else this.walking = false;

    if (this.save.cat) this.followPet(dt);

    for (const p of this.parts) {
      p.t += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
    if (this.room.id === "courtyard" && this.save.finished && !this.mini && Math.random() < dt * 16)
      this.parts.push({ x: rnd(156, 184), y: rnd(56, 92), vx: rnd(-5, 5), vy: rnd(-26, -12), t: 0, life: rnd(0.6, 1.4), color: Math.random() < 0.5 ? "#ffb347" : "#ffe08a", size: 1, g: -8 });

    if (this.view.phase === "title") {
      const span = WIDE - this.vw;
      this.cam = [span * (0.5 + 0.5 * Math.sin(this.calm ? 0 : this.clock * 0.12)), (TALL - this.vh) / 2];
      return;
    }
    if (this.pan > 0) {
      this.pan -= dt;
      const k = clamp(this.pan / 3.2, 0, 1);
      const ease = k * k * (3 - 2 * k);
      const to = this.aim();
      this.cam = [to[0] + (WIDE - this.vw - to[0]) * ease, to[1]];
      return;
    }
    const to = this.aim();
    const k = Math.min(1, dt * 5);
    this.cam = [this.cam[0] + (to[0] - this.cam[0]) * k, this.cam[1] + (to[1] - this.cam[1]) * k];
  }

  private walk(dt: number) {
    const v = 62;
    let dx = 0;
    let dy = 0;
    if (this.hold && (this.hold.t += dt) > 0.22) {
      const x = this.hold.x + this.cam[0];
      const y = this.hold.y + this.cam[1];
      if (Math.hypot(x - this.pos[0], y - this.pos[1]) > 5 && Math.floor(this.hold.t * 8) !== Math.floor((this.hold.t - dt) * 8)) this.walkTo(x, y);
    }
    if (this.keys.size) {
      dx = (this.keys.has("ArrowRight") ? 1 : 0) - (this.keys.has("ArrowLeft") ? 1 : 0);
      dy = (this.keys.has("ArrowDown") ? 1 : 0) - (this.keys.has("ArrowUp") ? 1 : 0);
      const l = Math.hypot(dx, dy) || 1;
      dx = (dx / l) * v * dt;
      dy = (dy / l) * v * 0.8 * dt;
      const [x, y] = this.pos;
      if (this.ground.has(x + dx, y + dy)) this.pos = [x + dx, y + dy];
      else if (dx && this.ground.has(x + dx, y)) this.pos = [x + dx, y];
      else if (dy && this.ground.has(x, y + dy)) this.pos = [x, y + dy];
    } else {
      let left = v * dt;
      while (left > 0 && this.route.length) {
        const [tx, ty] = this.route[0];
        const l = Math.hypot(tx - this.pos[0], ty - this.pos[1]);
        if (l <= left) {
          this.pos = [tx, ty];
          left -= l;
          this.route.shift();
          if (!this.route.length) {
            this.walking = false;
            this.arrive();
            return;
          }
        } else {
          dx = ((tx - this.pos[0]) / l) * left;
          dy = ((ty - this.pos[1]) / l) * left;
          this.pos = [this.pos[0] + dx, this.pos[1] + dy];
          left = 0;
        }
      }
    }
    this.walking = !!(dx || dy);
    if (!this.walking) return;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) {
      this.dir = "s";
      this.flip = dx < 0;
    } else {
      this.dir = dy < 0 ? "u" : "d";
      this.flip = false;
    }
    const was = Math.floor(this.stride);
    this.stride += dt * 7;
    if (Math.floor(this.stride) !== was && was % 2 === 0) this.sfxStep();
  }

  private sfxStep() {
    this.sound.sfx("step" as Sfx);
  }

  private followPet(dt: number) {
    const tx = this.pos[0] + (this.flip ? 15 : -15);
    const ty = this.pos[1] + 2;
    const d = Math.hypot(tx - this.petPos[0], ty - this.petPos[1]);
    this.petWalk = d > (this.petWalk ? 2 : 14);
    if (!this.petWalk) return;
    const s = Math.min(d, (d > 40 ? 90 : 54) * dt);
    const dx = ((tx - this.petPos[0]) / d) * s;
    this.petFlip = dx < 0;
    this.petPos = [this.petPos[0] + dx, this.petPos[1] + ((ty - this.petPos[1]) / d) * s];
  }

  // ---------------------------------------------------------------- drawing

  private makeGlow(k: HTMLCanvasElement, rgb: string) {
    k.width = k.height = 64;
    const c = k.getContext("2d")!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},.85)`);
    g.addColorStop(0.35, `rgba(${rgb},.34)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }

  /** Recolour the purple cloth of the wizard sprites. */
  private paintHero() {
    const a = this.img.get("atlas");
    if (!a) return;
    this.hero.width = a.width;
    this.hero.height = a.height;
    const c = this.hero.getContext("2d", { willReadFrequently: true })!;
    c.clearRect(0, 0, a.width, a.height);
    c.drawImage(a, 0, 0);
    if (this.save.skin === "violet") return;
    const ramp = SKINS[this.save.skin].ramp.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    for (const [n, [x, y, w, h]] of Object.entries(ATLAS)) {
      if (!/^(w[dus]\d|cast|read|cheer|hurt|sneak|freeze)/.test(n)) continue;
      const im = c.getImageData(x, y, w, h);
      const d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
        if (!d[i + 3] || b < g + 10 || r < g || b < r * 0.8) continue;
        const l = clamp((r * 0.4 + g * 0.35 + b * 0.25 - 25) / 100, 0, 1);
        const [p, q, k] = l < 0.5 ? [ramp[0], ramp[1], l * 2] : [ramp[1], ramp[2], l * 2 - 1];
        for (let j = 0; j < 3; j++) d[i + j] = p[j] + (q[j] - p[j]) * k;
      }
      c.putImageData(im, x, y);
    }
  }

  private sprite(c: CanvasRenderingContext2D, name: SpriteName, x: number, y: number, o: DrawOpts = {}) {
    const [sx, sy, w, h] = ATLAS[name];
    const s = o.scale ?? 1;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (o.rot) c.rotate(o.rot);
    if (o.flip) c.scale(-1, 1);
    if (o.alpha !== undefined) c.globalAlpha = clamp(o.alpha, 0, 1);
    c.drawImage(this.hero, sx, sy, w, h, -Math.round((w * s) / 2), -Math.round(o.mid ? (h * s) / 2 : h * s), Math.round(w * s), Math.round(h * s));
    c.restore();
  }

  private glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, cold = false) {
    c.save();
    c.globalCompositeOperation = "screen";
    c.globalAlpha = clamp(a, 0, 1);
    c.drawImage(cold ? this.cold : this.warm, Math.round(x - r), Math.round(y - r), r * 2, r * 2);
    c.restore();
  }

  private burst(x: number, y: number, n: number, colors: string[]) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const s = rnd(8, 26 + n);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 14, t: 0, life: rnd(0.35, 0.95), color: colors[i % colors.length], size: Math.random() < 0.3 ? 2 : 1, g: 60 });
    }
  }

  private gloom() {
    const s = this.save;
    const id = this.room.id;
    if (this.view.phase === "title") return 0.2;
    if (s.finished) return 0;
    if (id === "courtyard") return 0.46 - s.embers.length * 0.06;
    if (id === "dungeon") return s.boss ? 0.05 : 0.38;
    return s.embers.includes(this.room.ember!) ? 0.04 : 0.42;
  }

  private draw() {
    const c = this.c;
    const run = this.mini && this.view.mini?.stage !== "intro" ? this.mini : null;
    const [cx, cy] = [Math.round(this.cam[0]), Math.round(this.cam[1])];
    const q = this.quake > 0.3 ? this.quake : 0;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#07141a";
    c.fillRect(0, 0, this.vw, this.vh);
    const jx = Math.round(rnd(-q, q) / 2);
    const jy = Math.round(rnd(-q, q) / 2);

    c.translate(-cx + jx, -cy + jy);
    this.drawRoom(c, !run);
    if (run?.world) {
      run.draw(c);
      this.drawParts(c);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (run && !run.world) {
      c.fillStyle = "rgba(6,16,22,.8)";
      c.fillRect(0, 0, this.vw, this.vh);
      c.translate(jx, jy);
      run.draw(c);
      this.drawParts(c);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (this.flash) {
      c.fillStyle = `rgba(255,236,190,${this.flash * 0.85})`;
      c.fillRect(0, 0, this.vw, this.vh);
    }
    if (this.fade) {
      c.fillStyle = `rgba(5,12,18,${this.fade})`;
      c.fillRect(0, 0, this.vw, this.vh);
    }
    this.placeLabels(cx, cy);
  }

  private drawParts(c: CanvasRenderingContext2D) {
    for (const p of this.parts) {
      c.globalAlpha = 1 - (p.t / p.life) ** 2;
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    c.globalAlpha = 1;
  }

  private shadow(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.fillStyle = "rgba(8,10,24,.35)";
    c.fillRect(Math.round(x - r), Math.round(y - 1), r * 2, 2);
    c.fillRect(Math.round(x - r + 2), Math.round(y - 2), r * 2 - 4, 4);
  }

  private drawRoom(c: CanvasRenderingContext2D, full: boolean) {
    const t = this.clock;
    const pic = this.picture;
    if (pic) c.drawImage(pic, 0, 0);
    if (!full && this.mini?.world) this.mini.under?.(c);

    // Water glints
    if (this.shine.length) {
      const beat = Math.floor(t * 5);
      const n = Math.min(110, this.shine.length / 8);
      for (let i = 0; i < n; i++) {
        const [x, y] = this.shine[(i * 7919 + (beat + (i % 5)) * 104729) % this.shine.length];
        c.fillStyle = i % 3 ? "rgba(214,255,248,.32)" : "rgba(255,255,255,.55)";
        c.fillRect(x, y, i % 4 ? 1 : 2, 1);
      }
    }

    if (full) {
      if (this.room.id === "courtyard" && this.save.embers.length >= EMBERS_NEEDED) this.drawSeal(c, t);
      if (full && this.room.id === "courtyard" && this.save.finished) this.glow(c, 170, 76, 62 + Math.sin(t * 3) * 3, 0.5);
      const things: { y: number; draw: () => void }[] = [];
      for (const a of this.room.actors) {
        if (a.id === "mimic" && this.save.boss) {
          things.push({ y: a.y, draw: () => this.sprite(c, "mims5", a.x, a.y) });
          continue;
        }
        const name = a.frames[Math.floor(t * (a.fps ?? 1)) % a.frames.length];
        const bob = a.float ? (a.float < 0 ? -Math.abs(Math.sin(t * 2.4)) * -a.float : Math.sin(t * 2) * a.float) : 0;
        things.push({
          y: a.y,
          draw: () => {
            if (a.id !== "quill") this.shadow(c, a.x, a.y, 9);
            this.sprite(c, name, a.x, a.y + bob, { flip: a.flip, alpha: a.id === "margin" ? 0.86 : 1 });
          },
        });
      }
      if (this.view.phase === "play") {
        if (this.room.id === "courtyard" && !this.save.cat)
          things.push({ y: 126, draw: () => { this.shadow(c, 103, 126, 6); this.sprite(c, Math.floor(t * 1.2) % 3 ? "cat0" : "cat1", 103, 126); } });
        if (this.save.cat) {
          const [x, y] = this.petPos;
          const f: SpriteName = this.petWalk ? (Math.floor(t * 7) % 2 ? "catw0" : "catw1") : Math.floor(t * 1.2) % 3 ? "cat0" : "cat1";
          things.push({ y, draw: () => { this.shadow(c, x, y, 6); this.sprite(c, f, x, y, { flip: this.petWalk && this.petFlip }); } });
        }
        const [x, y] = this.pos;
        things.push({
          y,
          draw: () => {
            this.shadow(c, x, y, 8);
            const f = Math.floor(this.stride) % 4;
            const name = this.pose?.name ?? (`w${this.dir}${this.walking ? f : 1}` as SpriteName);
            const breathe = !this.walking && !this.pose && Math.sin(t * 2.2) > 0.6 ? 1 : 0;
            this.sprite(c, name, x, y - (this.walking && f % 2 ? 1 : 0) + breathe, { flip: this.dir === "s" && this.flip });
          },
        });
      }
      things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
    }

    // Night, with holes cut where the lamps are
    const g = this.gloom();
    const [cx, cy] = [Math.round(this.cam[0]), Math.round(this.cam[1])];
    const lamp: [number, number] = [this.pos[0] + (this.flip && this.dir === "s" ? -8 : 8), this.pos[1] - 20];
    const showHero = full && this.view.phase === "play";
    if (g > 0.03) {
      const d = this.dark.getContext("2d")!;
      d.globalCompositeOperation = "source-over";
      d.globalAlpha = 1;
      d.clearRect(0, 0, this.vw, this.vh);
      d.fillStyle = `rgba(8,12,40,${g})`;
      d.fillRect(0, 0, this.vw, this.vh);
      d.globalCompositeOperation = "destination-out";
      const cut = (x: number, y: number, r: number) => d.drawImage(this.warm, Math.round(x - cx - r), Math.round(y - cy - r), r * 2, r * 2);
      for (const [x, y, r] of this.room.lights) cut(x, y, r * 1.5);
      if (showHero) {
        cut(lamp[0], lamp[1] + 6, 52);
        cut(this.pos[0], this.pos[1] - 12, 34);
      }
      c.drawImage(this.dark, cx, cy);
    }
    this.room.lights.forEach(([x, y, r], i) => {
      const f = this.calm ? 0 : Math.sin(t * 7 + i * 2.1) * 0.05 + Math.sin(t * 13.7 + i * 5) * 0.04;
      this.glow(c, x, y, r * (1 + f * 0.6), 0.34 + f);
    });
    if (showHero) this.glow(c, lamp[0], lamp[1], 24, 0.4 + Math.sin(t * 5) * 0.04);

    this.drawWeather(c, t);

    if (full && this.view.phase === "play") {
      this.room.dust.forEach(([x, y], i) => {
        if (this.save.dust.includes(`${this.room.id}-${i}`)) return;
        const k = Math.sin(t * 2.6 + i * 2);
        this.sprite(c, "dust", x, y, { mid: true, alpha: 0.5 + k * 0.4, scale: k > 0.2 ? 1 : 0.7 });
      });
      this.drawParts(c);
      if (!this.busy) this.drawMarkers(c, t);
    }
  }

  private drawSeal(c: CanvasRenderingContext2D, t: number) {
    if (this.save.boss) return;
    c.save();
    c.translate(153, 121);
    c.scale(1, 0.4);
    c.globalCompositeOperation = "screen";
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.5 + i / 2) % 1;
      c.strokeStyle = `rgba(255,196,96,${0.8 * (1 - k)})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 12 + k * 34, 0, 7);
      c.stroke();
    }
    c.restore();
    this.glow(c, 153, 121, 34, 0.55 + Math.sin(t * 3) * 0.15);
  }

  /** Where to pin the arrow for a goal outside the view: room x, y and direction. */
  private beyond(s: Spot): [number, number, 1 | -1] | null {
    const x = s.box[0] + s.box[2] / 2 - this.cam[0];
    if (x > 6 && x < this.vw - 6) return null;
    const d = x < 6 ? -1 : 1;
    const y = clamp(s.box[1] + s.box[3] / 2, this.cam[1] + 30, this.cam[1] + this.vh - 24);
    return [Math.round(this.cam[0] + (d < 0 ? 10 : this.vw - 10)), Math.round(y), d];
  }

  private drawMarkers(c: CanvasRenderingContext2D, t: number) {
    const near = this.nearSpot();
    for (const s of this.room.spots) {
      if (!this.shown(s) || !this.isGoal(s)) continue;
      const x = Math.round(s.box[0] + s.box[2] / 2);
      const edge = this.beyond(s);
      if (edge) {
        // Off screen: a tappable arrow at the edge points the way.
        const [ex, ey, d] = edge;
        const nudge = Math.round(Math.sin(t * 5) * 1.5) * d;
        c.fillStyle = "#3a1d0c";
        c.fillRect(ex - 7, ey - 7, 14, 14);
        c.fillStyle = "#ffcf5c";
        for (let i = 0; i < 5; i++) c.fillRect(ex + d * (2 - i) + nudge, ey - i, 1, i * 2 + 1);
        continue;
      }
      // Exits at the front have a gold name tag, which is enough.
      if ((s.kind === "door" && s.box[1] > 130) || near === s) continue;
      const y = Math.round(Math.max(this.cam[1] + 24, s.box[1] - 1) + Math.sin(t * 4) * 2);
      c.fillStyle = "#3a1d0c";
      c.fillRect(x - 5, y - 8, 11, 6);
      c.fillRect(x - 3, y - 3, 7, 4);
      c.fillStyle = "#ffcf5c";
      c.fillRect(x - 4, y - 7, 9, 3);
      c.fillRect(x - 3, y - 4, 7, 1);
      c.fillRect(x - 2, y - 3, 5, 1);
      c.fillRect(x - 1, y - 2, 3, 1);
      c.fillRect(x, y - 1, 1, 1);
    }
  }

  private drawWeather(c: CanvasRenderingContext2D, t: number) {
    const w = this.room.weather;
    const wrap = (v: number, m: number) => ((v % m) + m) % m;
    for (const m of this.motes) {
      let x = m.x;
      let y = m.y;
      switch (w) {
        case "leaves":
          x = wrap(m.x + t * 9 * m.s + Math.sin(t * m.s + m.p) * 8, WIDE);
          y = wrap(m.y + t * 7 * m.s, TALL);
          c.fillStyle = m.p > 4 ? "#a8484d" : "#cf8a5a";
          c.fillRect(x, y, Math.sin(t * 3 + m.p) > 0 ? 2 : 1, 1);
          break;
        case "rain":
          x = wrap(m.x - t * 30, WIDE);
          y = wrap(m.y + t * 190 * m.s, TALL);
          c.fillStyle = "rgba(180,230,226,.34)";
          c.fillRect(x, y, 1, 5);
          break;
        case "snow":
          x = wrap(m.x - t * 12 * m.s + Math.sin(t + m.p) * 5, WIDE);
          y = wrap(m.y + t * 14 * m.s, TALL);
          c.fillStyle = "rgba(236,244,255,.75)";
          c.fillRect(x, y, m.s > 0.85 ? 2 : 1, m.s > 0.85 ? 2 : 1);
          break;
        case "stars":
          if (y > 62) y *= 0.34;
          c.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.max(0, Math.sin(t * 2 * m.s + m.p))})`;
          c.fillRect(x, y, 1, 1);
          break;
        case "sparks": {
          const k = wrap(m.p / 9 + t * 0.25 * m.s, 1);
          x = 193 + Math.sin(m.p * 7) * 14 + Math.sin(t * 2 + m.p) * 6;
          y = 74 - k * 60;
          c.fillStyle = `rgba(255,170,74,${1 - k})`;
          c.fillRect(x, y, 1, 1);
          break;
        }
        case "mist": {
          x = wrap(m.x + t * 5 * m.s, WIDE + 90) - 45;
          y = 96 + m.y * 0.4;
          c.save();
          c.globalAlpha = 0.09;
          c.drawImage(this.cold, x - 45, y - 12, 90, 26);
          c.restore();
          break;
        }
        case "fireflies": {
          x = m.x + Math.sin(t * 0.5 * m.s + m.p) * 16;
          y = 40 + m.y * 0.7 + Math.cos(t * 0.7 * m.s + m.p * 2) * 9;
          const a = Math.max(0, Math.sin(t * 1.7 * m.s + m.p));
          c.fillStyle = `rgba(214,255,150,${a})`;
          c.fillRect(x, y, 1, 1);
          if (a > 0.5) this.glow(c, x, y, 5, a * 0.5);
          break;
        }
        case "motes":
          x = wrap(m.x + Math.sin(t * 0.4 + m.p) * 10, WIDE);
          y = wrap(m.y - t * 3 * m.s, TALL);
          c.fillStyle = `rgba(255,236,190,${0.2 + 0.25 * Math.sin(t + m.p)})`;
          c.fillRect(x, y, 1, 1);
          break;
      }
    }
  }

  private placeLabels(cx: number, cy: number) {
    const near = this.busy ? null : this.nearSpot();
    for (const s of this.room.spots) {
      const el = this.marks.get(s.id);
      if (!el) continue;
      const x = s.box[0] + s.box[2] / 2 - cx;
      const above = s.above || s.kind === "look";
      const y = (above ? s.box[1] : s.box[1] + s.box[3]) - cy;
      const goal = this.isGoal(s);
      const show = !this.busy && this.shown(s) && x > 4 && x < this.vw - 4 && (above || y > 10) && (s.kind === "door" || goal || near === s);
      el.style.opacity = show ? "1" : "0";
      if (!show) continue;
      el.dataset.near = near === s ? "1" : "0";
      el.dataset.goal = goal ? "1" : "0";
      const half = el.offsetWidth / 2 + 4;
      const px = clamp(x * this.scale, half, this.vw * this.scale - half);
      const py = clamp(y * this.scale - (above ? el.offsetHeight + 4 : 0), 6, this.vh * this.scale - el.offsetHeight - (this.vw > this.vh ? 70 : 6));
      el.style.transform = `translate(${px}px, ${py}px) translate(-50%, 0)`;
    }
  }
}
