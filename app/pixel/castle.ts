import { canvasWriter, Grid } from "./grid.ts";
import { landscape, animateLake, height } from "./landscape.ts";

export function showCastle(root: HTMLElement) {
  const canvas = root.querySelector("canvas")!;
  const pause = root.querySelector<HTMLButtonElement>(".motion")!;
  const spire = root.querySelector<HTMLButtonElement>(".spire")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reduced.matches || localStoragePreference();
  let visible = false;
  let timer = 0;
  let seconds = 0;
  let spellAt = -10;
  let draw = resize; // A keypress can arrive before the first ResizeObserver callback.

  function localStoragePreference() {
    try { return localStorage.getItem("pauseCastle") === "true"; } catch { return false; }
  }

  function resize() {
    if (!root.clientHeight) return;
    const width = Math.max(214, Math.round(root.clientWidth * height / root.clientHeight));
    const scene = landscape(width, document.documentElement.classList.contains("dark"));
    const frame = new Grid(width, height);
    const paint = canvasWriter(canvas, frame);
    draw = () => {
      animateLake(scene, frame, seconds, seconds - spellAt);
      paint();
    };
    draw();
  }

  function schedule() {
    window.clearInterval(timer);
    pause.ariaPressed = String(paused);
    pause.ariaLabel = paused ? "Play castle animation" : "Pause castle animation";
    if (visible && !document.hidden && !paused) {
      timer = window.setInterval(() => { seconds += .1; draw(); }, 100);
    }
  }

  new ResizeObserver(resize).observe(root);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(root);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("themechange", resize);
  reduced.addEventListener("change", () => {
    paused = reduced.matches || localStoragePreference();
    schedule();
  });
  pause.onclick = () => {
    paused = !paused;
    try { localStorage.setItem("pauseCastle", String(paused)); } catch { /* Session only. */ }
    schedule();
  };
  spire.onclick = () => {
    spellAt = paused ? seconds - 1.25 : seconds;
    draw();
    if (paused) window.setTimeout(() => { spellAt = -10; draw(); }, 2200);
  };
}
