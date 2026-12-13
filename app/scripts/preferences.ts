const html = document.documentElement;
const toggle = document.querySelector<HTMLButtonElement>(".theme-toggle")!;
function label() {
  toggle.ariaLabel = html.classList.contains("dark") ? "Switch to day" : "Switch to night";
}
function save(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* The setting lasts until navigation. */ }
}
label();
toggle.onclick = () => {
  const dark = html.classList.toggle("dark");
  save("theme", dark ? "dark" : "light");
  label();
  document.dispatchEvent(new Event("themechange"));
};

const messages = [
  "I’m Pip. Three pages flew out of my book. Will you help me find them?",
  "Try the moon in the corner. Someone stays up very late in the tallest tower.",
  "I left you a clue at the foot of the page. Look for the tallest tower.",
];
let message = 0;
const note = document.getElementById("owl-note")!;
note.addEventListener("toggle", () => {
  if (!note.matches(":popover-open")) return;
  const deskLink = note.querySelector<HTMLAnchorElement>(".desk-link");
  try { if (deskLink) deskLink.hidden = !localStorage.getItem("sriraam.lastDraft"); } catch { /* Optional */ }
  note.querySelector("p")!.textContent = messages[message++ % messages.length];
});

for (const menu of document.querySelectorAll<HTMLElement>(".popover")) {
  const trigger = document.querySelector<HTMLElement>(`[popovertarget="${menu.id}"]`)!;
  if (!trigger) continue;
  function positionMenu() {
    const anchor = trigger.getBoundingClientRect();
    menu.style.left = Math.max(12, Math.min(anchor.left, innerWidth - menu.offsetWidth - 12)) + "px";
    const top = anchor.bottom + 6;
    menu.style.top = (top + menu.offsetHeight < innerHeight ? top : Math.max(8, anchor.top - menu.offsetHeight - 6)) + "px";
  }
  menu.addEventListener("toggle", () => {
    if (menu.matches(":popover-open")) {
      positionMenu();
      window.addEventListener("resize", positionMenu);
      window.addEventListener("scroll", positionMenu, { passive: true });
    } else {
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu);
    }
  });
}

const typeMenu = document.querySelector<HTMLElement>("#type-menu")!;
const choices = typeMenu.querySelectorAll("button");
for (const option of choices) {
  option.ariaPressed = String((html.dataset.font || "serif") === option.dataset.choice);
  option.onclick = () => {
    const anchor = scrollY && Array.from(document.querySelectorAll(".prose > *"))
      .find(node => node.getBoundingClientRect().bottom > 84) || undefined;
    const start = anchor?.getBoundingClientRect().top || 0;
    const value = option.dataset.choice!;
    html.dataset.font = value;
    save("fontFamily", value);
    choices.forEach(button => button.ariaPressed = String(option === button));
    typeMenu.hidePopover();
    if (anchor) {
      const restore = () => window.scrollBy(0, anchor.getBoundingClientRect().top - start);
      requestAnimationFrame(() => { restore(); document.fonts.ready.then(restore); });
    }
  };
}
