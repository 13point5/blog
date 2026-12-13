import { asMarkdown, calendarDate, currentKey, fromMarkdown, hasText, listDrafts, newDraft,
  removeDraft, saveDraft, slugify, wordCount, type Draft } from "./drafts";
import { format } from "./format";
import { prompts } from "./prompts";

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const title = find<HTMLTextAreaElement>("#headline");
const summary = find<HTMLTextAreaElement>("#summary");
const body = find<HTMLTextAreaElement>("#body");
const promptLine = find(".writing-prompt");
const starters = document.querySelector<HTMLElement>(".starters");
const shelf = find<HTMLDialogElement>("#shelf");
const sheet = find(".sheets");
const editor = find("#editor");
const paper = find("#paper");
const review = find<HTMLButtonElement>("#preview");
const save = find<HTMLButtonElement>("#save");
const download = find<HTMLButtonElement>("#download");
const status = find("#save span");
const file = find<HTMLInputElement>("#file");
const dateFormat = new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", year:"numeric"});
let draft: Draft;
let dirty = false;
let timer = 0;
let position = 0;

function message(text = "", box = find(".desk-alert")) {
  box.textContent = text;
  box.hidden = !text;
}

function sizeFields() {
  if (editor.hidden || CSS.supports("field-sizing", "content")) return;
  for (const field of [title, summary, body]) {
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
  }
}

function updateControls() {
  const empty = !hasText(draft);
  if (starters) starters.hidden = !empty || !promptLine.hidden;
  review.disabled = empty;
  save.disabled = empty && !draft.revision;
  download.disabled = empty && !draft.revision;
  sizeFields();
}

function countWords() {
  const count = wordCount(draft.body);
  find("#words").textContent = count.toLocaleString() + (count === 1 ? " word" : " words") +
    (count < 200 ? "" : " · " + Math.ceil(count / 220) + " min read");
}

function remember() {
  try { localStorage.setItem(currentKey, draft.id); } catch { /* A preference only. */ }
}

function flush() {
  window.clearTimeout(timer);
  if (!dirty) return true;
  countWords();
  try {
    const saved = saveDraft(localStorage, draft);
    message(saved.id !== draft.id ? "Another tab changed this draft. Your edits were saved as a separate copy." : "");
    draft = saved;
    dirty = false;
    status.textContent = "Saved in this browser";
    remember();
    return true;
  } catch {
    status.textContent = "Unsaved · Retry";
    message("This browser couldn’t save your draft. Export it before leaving this page.");
    return false;
  }
}

function changed() {
  draft.title = title.value;
  draft.summary = summary.value;
  draft.body = body.value;
  dirty = true;
  status.textContent = "Saving…";
  updateControls();
  window.clearTimeout(timer);
  timer = window.setTimeout(flush, 350);
}

function compose(next: Draft, focus = true, prompt = "") {
  if (!flush()) return;
  draft = next;
  promptLine.hidden = !prompt;
  promptLine.textContent = prompt;
  title.value = next.title;
  summary.value = next.summary;
  body.value = next.body;
  message();
  status.textContent = draft.revision ? "Saved in this browser" : "Autosaves in this browser";
  shelf.close();
  setPreview(false);
  countWords();
  updateControls();
  if (hasText(next) && !next.revision) {
    dirty = true;
    flush();
  } else if (!prompt) remember();
  sheet.scrollTo(0, 0);
  if (focus) (title.value ? body : title).focus();
}

function setPreview(on: boolean) {
  review.textContent = on ? "Edit" : "Preview";
  paper.hidden = !on;
  editor.hidden = on;
  sheet.tabIndex = on ? 0 : -1;
  if (on) sheet.focus({preventScroll: true});
  if (!on) paper.querySelector(".prose")!.replaceChildren();
}

review.onclick = async () => {
  if (!paper.hidden) {
    setPreview(false);
    sizeFields();
    sheet.scrollTo(0, position);
    return;
  }
  flush();
  review.disabled = true;
  try {
    const { preview } = await import("./preview");
    const date = draft.date || calendarDate();
    const time = paper.querySelector("time")!;
    time.dateTime = date;
    time.textContent = dateFormat.format(new Date(date + "T12:00:00"));
    paper.querySelector("h1")!.textContent = draft.title || "Untitled";
    paper.querySelector(".prose")!.replaceChildren(preview(draft.body));
    position = sheet.scrollTop;
    setPreview(true);
    sheet.scrollTo(0, 0);
  } catch {
    message("The preview couldn’t open. You can keep editing or export the Markdown.");
  } finally {
    review.disabled = false;
  }
};

function apply(action: string) {
  const edit = format(body.value, body.selectionStart, body.selectionEnd, action);
  body.focus({preventScroll: true});
  body.setSelectionRange(edit.start, edit.end);
  // Preserve the native undo stack on browsers with insertText support.
  if (!document.execCommand?.("insertText", false, edit.insert)) {
    body.setRangeText(edit.insert, edit.start, edit.end);
    changed();
  }
  body.setSelectionRange(edit.from, edit.to);
}

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-fmt]")) {
  button.onmousedown = event => event.preventDefault();
  button.onclick = () => apply(button.dataset.fmt!);
}
document.addEventListener("keydown", event => {
  if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.isComposing || document.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  const shortcuts: Record<string, string> = { b: "bold", i: "italic", k: "link" };
  if (key === "s") {
    event.preventDefault();
    flush();
  } else if (event.target === body && shortcuts[key]) {
    event.preventDefault();
    apply(shortcuts[key]);
  }
});

function showDrafts() {
  const list = find(".draft-list");
  const template = find<HTMLTemplateElement>("#draft-row");
  list.replaceChildren();
  message("", find(".shelf-alert"));
  try {
    const all = listDrafts(localStorage);
    if (!all.length) list.textContent = "No drafts yet.";
    for (const item of all) {
      const row = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
      const name = item.title.trim() || "Untitled";
      row.querySelector(".draft-name")!.textContent = name;
      const count = wordCount(item.body);
      row.querySelector(".details")!.textContent = dateFormat.format(item.updated) + " · " +
        count.toLocaleString() + (count === 1 ? " word" : " words") + (item.id === draft.id ? " · Open" : "");
      row.querySelector<HTMLButtonElement>(".open-draft")!.onclick = () => compose(item);
      const remove = row.querySelector<HTMLButtonElement>(".remove")!;
      remove.ariaLabel = "Delete " + name;
      remove.onclick = () => confirmRemoval(item);
      list.append(row);
    }
  } catch {
    message("Browser storage is unavailable. Export a Markdown file to keep your work.", find(".shelf-alert"));
  }
}

if (shelf.querySelector("#backup")) {
  import("./backup").then(({enableBackups}) => enableBackups(shelf, showDrafts));
}

function confirmRemoval(item: Draft) {
  const confirm = find<HTMLDialogElement>("#confirm-remove");
  confirm.querySelector("strong")!.textContent = item.title || "Untitled";
  confirm.returnValue = "";
  confirm.onclose = () => {
    if (confirm.returnValue !== "delete") return;
    try {
      if (!removeDraft(localStorage, item)) {
        showDrafts();
        message("This draft changed in another tab. Check the latest version first.", find(".shelf-alert"));
      } else if (draft.id === item.id) compose(newDraft());
      else showDrafts();
    } catch {
      message("Couldn’t remove this draft. Try again.", find(".shelf-alert"));
    }
  };
  confirm.showModal();
}

find("#drafts").onclick = () => {
  if (!flush()) return;
  showDrafts();
  shelf.showModal();
};
find("#help").onclick = () => find<HTMLDialogElement>("#guide").showModal();
for (const button of document.querySelectorAll<HTMLButtonElement>(".exit")) {
  button.onclick = () => button.closest("dialog")!.close();
}
find("#new").onclick = find("#create").onclick = () => compose(newDraft());
for (const starter of document.querySelectorAll<HTMLButtonElement>(".starters button")) {
  starter.onclick = () => compose(newDraft({
    title: starter.querySelector("span")!.textContent!,
    summary: starter.dataset.summary,
    slug: starter.dataset.slug,
  }));
}

download.onclick = () => {
  flush();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([asMarkdown(draft)], {type: "text/markdown;charset=utf-8"}));
  link.download = slugify(draft.slug || draft.title) + ".md";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
find("#import").onclick = () => file.click();
file.onchange = async () => {
  const upload = file.files?.[0];
  if (!upload) return;
  file.value = "";
  if (upload.size > 2_000_000 || !/\.(mdx?|txt|markdown)$/i.test(upload.name)) {
    message("Choose a Markdown or text file under 2 MB.", find(".shelf-alert"));
    return;
  }
  try {
    const text = await upload.text();
    if (text.includes("\0")) throw Error("Binary file");
    compose(fromMarkdown(text, upload.name));
  } catch {
    message("This file couldn’t be opened as text.", find(".shelf-alert"));
  }
};

save.onclick = flush;
editor.addEventListener("input", changed);
// WebKit can leave the last line offscreen when pasting into an expanding field.
body.addEventListener("input", () => {
  if (body.selectionStart !== body.value.length) return;
  requestAnimationFrame(() => {
    const end = body.getBoundingClientRect().bottom;
    const viewport = window.visualViewport;
    const bottom = Math.min(sheet.getBoundingClientRect().bottom,
      viewport ? viewport.offsetTop + viewport.height : innerHeight);
    if (end > bottom - 8) sheet.scrollBy(0, end - bottom + 28);
  });
});
window.addEventListener("resize", sizeFields);
document.fonts.ready.then(sizeFields);
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
window.addEventListener("pagehide", flush);
window.addEventListener("beforeunload", event => {
  if (!flush()) {
    event.preventDefault();
  }
});

const inspiration = Object.entries(prompts).find(([role]) => "#" + role.toLowerCase() === location.hash);
if (inspiration) {
  // Visiting from the game never edits an existing draft or creates a file.
  compose(newDraft(), false, inspiration[1]);
  history.replaceState(null, "", location.pathname);
} else {
  try {
    const id = localStorage.getItem(currentKey);
    const drafts = listDrafts(localStorage);
    compose(drafts.find(item => item.id === id) || (!id && drafts[0]) || newDraft(), false);
  } catch {
    compose(newDraft(), false);
    message("Browser storage is unavailable. Export a Markdown file before leaving this page.");
  }
}
