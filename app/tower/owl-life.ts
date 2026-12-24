import { drawOwl, OH, OW, type Pose } from "./owl-draw";
import { owlMind, type Trick } from "./policy";
import { PX } from "./stair-draw";

type Perch = { el: Element; l: number; r: number; y: number; from: number; to: number };
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const GLYPHS: Record<string, string[]> = {
  "+": ["...", ".#.", "###", ".#.", "..."],
  "1": [".#", "##", ".#", ".#", ".#"],
  z: ["###", "..#", ".#.", "#..", "###"],
};
class Gone extends Error {}

/** Everything the owl does. One of these exists per page load, and it moves from page to page. */
export class OwlLife {
  private c: CanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private on: Perch | null = null;
  private pointer = 0;
  private again: Trick | null = null;
  private happy = 0;
  private letter: HTMLElement | null = null;
  private giveBack = false;
  private dead = false;

  constructor(
    private el: HTMLElement,
    canvas: HTMLCanvasElement,
    private still: boolean,
  ) {
    this.c = canvas.getContext("2d")!;
    window.addEventListener("pointermove", this.follow, { passive: true });
    void this.live().catch((e) => {
      if (!(e instanceof Gone)) throw e;
    });
  }
  private follow = (e: PointerEvent) => {
    this.pointer = e.pageX;
  };
  stop() {
    this.dead = true;
    window.removeEventListener("pointermove", this.follow);
    this.drop();
  }
  private async rest(ms: number) {
    await wait(ms);
    if (this.dead) throw new Gone();
    while (document.hidden) {
      await wait(500);
      if (this.dead) throw new Gone();
    }
  }

  // ---- where it can sit
  private perches(all = false): Perch[] {
    const out: Perch[] = [];
    const tight: Perch[] = [];
    for (const el of document.querySelectorAll("[data-perch]")) {
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      const y = b.bottom + window.scrollY - 4;
      const seen = b.bottom > 110 && b.bottom < window.innerHeight - 8;
      if (!all && !seen) continue;
      // stay clear of the words: find the widest gap just above the line
      const need = 21 * PX;
      const taken: [number, number][] = [];
      const range = document.createRange();
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        if (!walk.currentNode.textContent?.trim()) continue;
        range.selectNodeContents(walk.currentNode);
        for (const r of range.getClientRects()) if (r.bottom > b.bottom - need) taken.push([r.left, r.right]);
      }
      taken.sort((p, q) => p[0] - q[0]);
      let from = b.left;
      let best: [number, number] = [0, 0];
      for (const [l, r] of [...taken, [b.right, b.right] as [number, number]]) {
        if (l - from > best[1] - best[0]) best = [from, l];
        from = Math.max(from, r);
      }
      const room = 12 * PX;
      const X = window.scrollX;
      if (best[1] - best[0] < room * 2) {
        // no gap. Good enough to squeeze in at the end, if there's nowhere better
        const x = b.right + X - room;
        tight.push({ el, l: b.left + X, r: b.right + X, y, from: x, to: x });
        continue;
      }
      out.push({ el, l: b.left + X, r: b.right + X, y, from: best[0] + X + room, to: best[1] + X - room });
    }
    return out.length ? out : tight;
  }
  private spot = (p: Perch) => p.from + Math.random() * (p.to - p.from);
  private put(x: number, y: number) {
    this.x = x;
    this.y = y;
    const X = Math.round((x - (OW * PX) / 2) / PX) * PX;
    this.el.style.transform = `translate(${X}px, ${Math.round(y - OH * PX)}px)`;
  }
  private pose(p: Pose = {}) {
    drawOwl(this.c, p);
  }
  private async play(frames: [Pose, number, number?][]) {
    for (const [p, ms, up] of frames) {
      if (up !== undefined && this.on) this.put(this.x, this.on.y - up * PX);
      this.pose(p);
      await this.rest(ms);
    }
  }
  private speck(text: string, dx: number, dy: number) {
    const w = [...text].reduce((n, ch) => n + GLYPHS[ch][0].length + 1, -1);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = 5;
    const c = cv.getContext("2d")!;
    c.fillStyle = getComputedStyle(document.body).color;
    let x = 0;
    for (const ch of text) {
      GLYPHS[ch].forEach((row, y) => [...row].forEach((q, i) => q === "#" && c.fillRect(x + i, y, 1, 1)));
      x += GLYPHS[ch][0].length + 1;
    }
    cv.className = "owl-speck";
    cv.style.cssText = `left:${this.x + dx}px;top:${this.y + dy}px;width:${w * PX}px;height:${5 * PX}px`;
    document.body.append(cv);
    window.setTimeout(() => cv.remove(), 1200);
  }

  // ---- the click
  treat() {
    if (!this.on) return;
    this.speck("+1", -10, -31 * PX);
    if (this.still) {
      owlMind.say("It would do a trick, but your device asks for less motion.");
      this.pose({ eyes: "joy" });
      window.setTimeout(() => this.pose(), 700);
      return;
    }
    const holding = !!this.letter;
    const top = owlMind.treat(holding);
    if (holding) this.giveBack = true;
    // "you liked that? I'll do it again"
    if (Math.random() < 0.7) this.again = top;
    this.happy = performance.now() + 620;
  }

  // ---- a life
  private async live() {
    this.pose();
    let first: Perch | undefined;
    while (!(first = this.perches()[0] ?? this.perches(true)[0])) await this.rest(120);
    this.on = first;
    this.put(first.to - (first.to - first.from) * 0.35, first.y);
    this.el.style.visibility = "visible";
    if (this.still) {
      for (;;) {
        const here = this.perches(true).find((p) => p.el === this.on?.el) ?? this.perches(true)[0];
        if (here) {
          if (here.el !== this.on.el) this.put(this.spot(here), here.y);
          else this.put(Math.min(Math.max(this.x, here.from), here.to), here.y);
          this.on = here;
        }
        await this.rest(400);
      }
    }
    await this.idle(1100);
    for (;;) {
      await this.settle();
      const reading = !!document.querySelector("[data-reading]");
      const trick =
        this.again ??
        owlMind.pick((t) => (t !== "fly" || this.perches().length > 1) && (t !== "steal" || (!reading && "highlights" in CSS)));
      this.again = null;
      owlMind.did(trick, 0.6);
      await this[trick]();
      owlMind.did(trick);
      await this.idle(reading ? 9000 + Math.random() * 9000 : 700 + Math.random() * 900);
    }
  }
  /** Follow the reader: if our line scrolled away or the page changed, go and find another. */
  private async settle() {
    const here = this.perches();
    const same = here.find((p) => p.el === this.on?.el);
    if (same) {
      this.on = same;
      if (Math.abs(this.y - same.y) > 1) this.put(Math.min(Math.max(this.x, same.from), same.to), same.y);
      return;
    }
    if (!here.length) return;
    const to = here.reduce((a, b) => (Math.abs(a.y - this.y) < Math.abs(b.y - this.y) ? a : b));
    // don't cross ten screens to get there
    const edge = window.scrollY + (this.y < window.scrollY ? -60 : window.innerHeight + 60);
    if (this.y < window.scrollY - 60 || this.y > window.scrollY + window.innerHeight + 60) this.put(this.x, edge);
    await this.glide(to);
  }
  private async idle(ms: number) {
    const end = performance.now() + ms;
    let blink = 0;
    while (performance.now() < end) {
      if (performance.now() < this.happy) {
        await this.play([
          [{ tall: -3, eyes: "joy" }, 110],
          [{ tall: 1, eyes: "joy" }, 110],
        ]);
        continue;
      }
      if (this.again) break;
      const d = this.pointer - this.x;
      const dir = !this.pointer || Math.abs(d) < 60 ? 0 : Math.sign(d);
      blink = blink ? 0 : Math.random() < 0.07 ? 1 : 0;
      this.pose({ turn: dir * (Math.abs(d) > 260 ? 2 : 1), eyes: blink ? "shut" : "open" });
      const lost = !this.perches().some((p) => p.el === this.on?.el);
      if (lost && this.perches().length) await this.settle();
      await this.rest(blink ? 120 : 180);
    }
    this.pose();
  }

  // ---- tricks
  private async hop() {
    for (let k = 0; k < 2; k++)
      await this.play([
        [{ tall: -5 }, 130, 0],
        [{ tall: 5 }, 40, 4],
        [{ tall: 4, wing: -0.6, eyes: "joy" }, 50, 9],
        [{ tall: 2, wing: 0.4, eyes: "joy" }, 60, 12],
        [{ wing: 0.8, eyes: "joy" }, 80, 13],
        [{ wing: 0.8, eyes: "joy" }, 60, 12],
        [{ tall: 1, wing: 0.4 }, 45, 8],
        [{ tall: 3 }, 35, 3],
        [{ tall: -6, eyes: "shut" }, 110, 0],
        [{ tall: -2 }, 50, 0],
      ]);
    this.pose();
  }
  private async spin() {
    for (const turn of [1, 3, 5, 7, 9]) await this.play([[{ turn }, 45]]);
    await this.play([[{ turn: 12 }, 150]]);
    for (const turn of [-9, -7, -5, -3, -1, 0]) await this.play([[{ turn }, 45]]);
    await this.play([
      [{}, 220],
      [{ flip: true }, 1050],
      [{ flip: true, eyes: "shut" }, 110],
      [{ flip: true }, 400],
      [{}, 220],
    ]);
  }
  private async nap() {
    for (let i = 0; i < 3; i++) {
      this.speck("z", 34, -26 * PX);
      await this.play([
        [{ tall: -5, eyes: "shut" }, 620],
        [{ tall: -4, eyes: "shut" }, 620],
      ]);
    }
    await this.play([
      [{ tall: 5, eyes: "wide" }, 300],
      [{}, 120],
    ]);
  }
  private async dance() {
    for (let i = 0; i < 4; i++)
      await this.play([
        [{ tall: -3, eyes: "joy" }, 90],
        [{ lean: -4, eyes: "joy", wing: 0.7 }, 180],
        [{ tall: -3, eyes: "joy" }, 90],
        [{ lean: 4, eyes: "joy", wing: 0.7 }, 180],
      ]);
    this.pose();
  }
  private async wing(x: number, y: number) {
    const x0 = this.x;
    const y0 = this.y;
    const far = Math.hypot(x - x0, y - y0);
    const time = Math.min(1500, Math.max(430, far * 1.5));
    await this.play([[{ tall: -5 }, 120]]);
    const t0 = performance.now();
    for (let i = 0; ; i++) {
      const t = Math.min(1, (performance.now() - t0) / time);
      const e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      this.put(x0 + (x - x0) * e, y0 + (y - y0) * e - Math.sin(Math.PI * t) * Math.min(80, far * 0.3));
      this.pose({ wing: [1, 0.2, -0.8, -0.1][i % 4], turn: Math.sign(x - x0) * 2, tall: 1, open: true });
      this.carry();
      if (t >= 1) break;
      await this.rest(55);
    }
  }
  private async glide(to: Perch) {
    const x = this.spot(to);
    await this.wing(x, to.y);
    this.on = to;
    this.put(x, to.y);
    await this.play([
      [{ tall: -5, eyes: "shut" }, 100],
      [{ tall: 2 }, 60],
      [{}, 60],
    ]);
  }
  private async fly() {
    const go = this.perches().filter((p) => p.el !== this.on?.el);
    if (go.length) await this.glide(go[Math.floor(Math.random() * go.length)]);
  }
  private carry() {
    const l = this.letter;
    if (l) l.style.transform = `translate(${this.x - l.offsetWidth / 2}px, ${this.y - 5 * PX}px)`;
  }
  private drop() {
    if ("highlights" in CSS) CSS.highlights.delete("stolen");
    this.letter?.remove();
    this.letter = null;
    this.giveBack = false;
  }
  private async steal() {
    // any letter from a title that's on screen
    const titles = [...document.querySelectorAll("[data-letters]")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.top > 70 && r.bottom < window.innerHeight - 20;
    });
    const el = titles[Math.floor(Math.random() * titles.length)];
    const node = el && document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    if (!el || !(node instanceof Text)) return this.hop();
    const spots = [...node.data].flatMap((ch, i) => (/[a-z]/i.test(ch) ? [i] : []));
    const i = spots[Math.floor(Math.random() * spots.length)];
    const range = document.createRange();
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const over = () => {
      const r = range.getBoundingClientRect();
      return [r.left + window.scrollX + r.width / 2, r.bottom + window.scrollY - 2 * PX] as const;
    };
    const home = this.on;
    await this.wing(...over());
    if (!el.isConnected) return;
    const css = getComputedStyle(el);
    const l = document.createElement("span");
    l.className = "owl-loot";
    l.textContent = node.data[i];
    l.style.font = css.font;
    l.style.lineHeight = "1";
    l.setAttribute("aria-hidden", "true");
    document.body.append(l);
    this.letter = l;
    CSS.highlights.set("stolen", new Highlight(range));
    this.carry();
    const nest = this.perches().find((p) => p.el === home?.el) ?? this.perches()[0];
    if (nest) {
      const x = this.spot(nest);
      await this.wing(x, nest.y - 4 * PX);
      this.on = nest;
    }
    owlMind.did("steal");
    owlMind.say("It took a letter. Click it to get the letter back.");
    const end = performance.now() + 11000;
    for (let k = 0; performance.now() < end && !this.giveBack && el.isConnected; k++) {
      // hovering with its prize
      if (this.on) this.put(this.x, this.on.y - (4 + [0, 1, 1, 0][k % 4]) * PX);
      this.pose({ wing: [1, 0.2, -0.8, -0.1][k % 4], open: true, tall: 1 });
      this.carry();
      await this.rest(85);
      // the reader has moved on, so the game's over
      if (k % 12 === 11 && !this.perches().some((p) => p.el === this.on?.el)) break;
    }
    const asked = this.giveBack;
    if (el.isConnected) await this.wing(...over());
    this.drop();
    if (!asked) owlMind.say("It put the letter back by itself. Good owl.");
    const back = this.perches().find((p) => p.el === this.on?.el) ?? this.perches()[0];
    if (back) await this.glide(back);
  }
}
