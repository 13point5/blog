const body = document.querySelector<HTMLElement>(".reader-body")!;
const progress = document.querySelector<HTMLElement>(".reading-progress")!;
const bar = document.querySelector<HTMLElement>(".site-header")!;
const sheet = document.querySelector<HTMLDialogElement>(".contents-sheet");
const lists = document.querySelectorAll<HTMLElement>(".toc-links");
const headings = Array.from(document.querySelectorAll<HTMLElement>("#top, .prose :is(h2,h3,h4,h5,h6)[id]"));
const sectionLabel = document.querySelector(".section-label");
let active = -1;

function reveal(list: HTMLElement) {
  const link = list.querySelector<HTMLElement>("[aria-current]");
  if (!link || !list.clientHeight) return;
  const top = link.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (top < 0 || top + link.offsetHeight > list.clientHeight) list.scrollTop += top - list.clientHeight / 2;
}

function update() {
  const top = bar.offsetHeight + 45;
  const remaining = body.getBoundingClientRect().bottom - innerHeight;
  const total = scrollY + remaining;
  const fraction = total <= 0 ? 1 : Math.min(1, Math.max(0, scrollY / total));
  progress.style.transform = "scaleX(" + fraction + ")";
  let index = 0;
  while (index + 1 < headings.length && (remaining <= 1 || headings[index + 1].getBoundingClientRect().top <= top)) index++;
  if (index !== active) {
    for (const list of lists) {
      list.querySelector("[aria-current]")?.removeAttribute("aria-current");
      list.children[index]?.setAttribute("aria-current", "location");
      reveal(list);
    }
    if (sectionLabel) sectionLabel.textContent = lists[0].children[index]?.textContent || "Contents";
    active = index;
  }
}
for (const heading of headings) heading.tabIndex = -1;
if (sheet) {
  const trigger = document.querySelector<HTMLButtonElement>(".contents-trigger")!;
  trigger.onclick = () => {
    sheet.showModal();
    reveal(sheet.querySelector("nav")!);
  };
  sheet.onclick = event => {
    if (event.target instanceof Element && (event.target.closest("a,button") || event.clientY < sheet.getBoundingClientRect().top)) sheet.close();
  };
  matchMedia("(min-width: 1120px)").addEventListener("change", () => sheet.close());
}
new ResizeObserver(update).observe(body);
window.addEventListener("scroll", update, {passive: true});
window.addEventListener("resize", update);
update();

for (const block of document.querySelectorAll<HTMLElement>(".code-block")) {
  const pre = block.querySelector("pre")!;
  const copy = block.querySelector<HTMLButtonElement>(".copy-code")!;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent || "");
      copy.textContent = "Copied";
    } catch {
      window.getSelection()?.selectAllChildren(pre);
      copy.textContent = "Text selected";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 2000);
  };
  const expand = block.querySelector<HTMLButtonElement>(".expand-code");
  if (expand) expand.onclick = () => {
    const open = pre.classList.toggle("expanded");
    expand.ariaExpanded = String(open);
    expand.textContent = open ? "Collapse" : "Expand";
  };
}

for (const gallery of document.querySelectorAll<HTMLElement>(".gallery")) {
  const slides = gallery.querySelector<HTMLElement>(".slides")!;
  const [prev, next] = gallery.querySelectorAll("button");
  const count = slides.children.length;
  prev.onclick = () => slides.scrollBy(-slides.clientWidth, 0);
  next.onclick = () => slides.scrollBy(slides.clientWidth, 0);
  slides.onscroll = () => {
    const index = Math.round(slides.scrollLeft / slides.clientWidth);
    gallery.querySelector("span")!.textContent = (index + 1) + " / " + count;
    prev.disabled = index === 0;
    next.disabled = index === count - 1;
  };
}

const viewer = document.querySelector<HTMLDialogElement>(".image-viewer")!;
const frame = viewer.querySelector<HTMLElement>(".viewer-scroll")!;
const zoom = viewer.querySelector<HTMLButtonElement>(".viewer-zoom")!;
const pages = viewer.querySelector<HTMLElement>(".viewer-pages")!;
const [back, next] = pages.querySelectorAll("button");
let images: HTMLImageElement[] = [];
let index = 0;

function displayImage(i: number) {
  if (!images[i]) return;
  index = i;
  const img = images[i].cloneNode() as HTMLImageElement;
  img.loading = "eager";
  frame.replaceChildren(img);
  pages.hidden = images.length < 2;
  back.disabled = i === 0;
  next.disabled = i === images.length - 1;
  pages.querySelector("span")!.textContent = (i + 1) + " / " + images.length;
  setZoom(false);
}
back.onclick = () => displayImage(index - 1);
next.onclick = () => displayImage(index + 1);
viewer.onkeydown = event => {
  if (frame.classList.contains("full-size")) return;
  if (event.key === "ArrowLeft") displayImage(index - 1);
  if (event.key === "ArrowRight") displayImage(index + 1);
};
function setZoom(enlarged: boolean, x = .5, y = .5) {
  frame.classList.toggle("full-size", enlarged);
  zoom.textContent = enlarged ? "Fit to screen" : "Actual size";
  frame.scrollTo(frame.scrollWidth * x - frame.clientWidth / 2, frame.scrollHeight * y - frame.clientHeight / 2);
}
zoom.onclick = () => setZoom(!frame.classList.contains("full-size"));
viewer.querySelector<HTMLButtonElement>(".viewer-close")!.onclick = () => viewer.close();
frame.onclick = event => {
  if (event.target instanceof HTMLImageElement) {
    const {width, height} = event.target;
    setZoom(!frame.classList.contains("full-size"), event.offsetX / width, event.offsetY / height);
  } else viewer.close();
};
for (const link of document.querySelectorAll<HTMLAnchorElement>(".chart .zoom")) {
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const img = link.querySelector("img")!;
    const gallery = link.closest(".gallery");
    images = gallery ? Array.from(gallery.querySelectorAll("img")) : [img];
    viewer.showModal();
    displayImage(images.indexOf(img));
  };
}
