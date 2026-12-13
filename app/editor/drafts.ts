// Each document gets its own key. Updating a paragraph never rewrites the shelf.
export type Draft = {
  id: string;
  revision: string;
  updated: number;
  title: string;
  summary: string;
  body: string;
  slug: string;
  date: string;
};

const prefix = "sriraam.draft.v1.";
export const currentKey = "sriraam.lastDraft";

export function newDraft(fields: Partial<Draft> = {}): Draft {
  return {
    title: "", summary: "", body: "", slug: "", date: "",
    ...fields, id: crypto.randomUUID(), revision: "", updated: 0,
  };
}

export function hasText(draft: Draft) {
  return !!(draft.title || draft.summary || draft.body);
}

export function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== "object") return false;
  const d = value as Draft;
  return typeof d.id === "string" && typeof d.revision === "string" &&
    /^[\da-f-]{36}$/.test(d.id) && /^[\da-f-]{36}$/.test(d.revision) &&
    Number.isSafeInteger(d.updated) && d.updated > 0 &&
    [d.title, d.summary, d.body, d.slug, d.date].every(field => typeof field === "string");
}

function read(store: Storage, key: string) {
  const raw = store.getItem(key);
  if (!raw) return;
  try {
    const value = JSON.parse(raw);
    if (isDraft(value) && key === prefix + value.id) return value;
  } catch { /* One broken entry should not hide other drafts. */ }
}

export function listDrafts(store: Storage): Draft[] {
  const all = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key?.startsWith(prefix)) continue;
    const draft = read(store, key);
    if (draft) all.push(draft);
  }
  return all.sort((a, b) => b.updated - a.updated);
}

export function saveDraft(store: Storage, draft: Draft) {
  // Preserve both versions if another tab changed or removed this draft.
  const previous = read(store, prefix + draft.id);
  const conflict = (previous?.revision || "") !== draft.revision;
  const next = conflict ? newDraft({...draft, title: (draft.title || "Untitled") + " (copy)"}) : draft;
  const saved = { ...next, updated: Date.now(), revision: crypto.randomUUID() };
  store.setItem(prefix + saved.id, JSON.stringify(saved));
  return saved;
}

export function restoreDrafts(store: Storage, drafts: unknown[]) {
  if (!Array.isArray(drafts) || !drafts.every(isDraft)) throw Error("Unrecognized backup format.");
  const existing = listDrafts(store);
  let added = 0;
  for (const draft of drafts) {
    const same = existing.some(d => d.title === draft.title && d.summary === draft.summary &&
      d.body === draft.body && d.slug === draft.slug && d.date === draft.date);
    if (!same) {
      // A changed version is a new local file. A retry after a full disk is safe.
      existing.push(saveDraft(store, newDraft(draft)));
      added++;
    }
  }
  return added;
}

export function removeDraft(store: Storage, draft: Draft) {
  const key = prefix + draft.id;
  if (read(store, key)?.revision !== draft.revision) return false;
  store.removeItem(key);
  return true;
}

export function wordCount(value: string) {
  return value.match(/[\p{Letter}\p{Number}]+(?:[’'-][\p{Letter}\p{Number}]+)*/gu)?.length || 0;
}

export function calendarDate() {
  const today = new Date();
  return new Date(today.valueOf() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function slugify(title: string) {
  return title.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .slice(0, 80).replace(/^-|-$/g, "") || "untitled";
}

export function asMarkdown(draft: Draft) {
  const fields = {
    title: draft.title || "Untitled",
    publishedAt: draft.date || calendarDate(),
    author: "Sriraam Raja",
    summary: draft.summary,
    draft: true,
  };
  const header = Object.entries(fields).map(([k, v]) => k + ": " + JSON.stringify(v));
  return ["---", ...header, "---", "", draft.body].join("\n");
}

// Only read the flat frontmatter this site uses. Never execute an imported file.
export function fromMarkdown(source: string, filename: string): Draft {
  let body = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const slug = slugify(filename.replace(/\.(mdx?|markdown|txt)$/i, ""));
  const header = body.match(/^---\n([\s\S]*?)\n---(?:\n\n?|$)/);
  if (header) {
    const get = (key: string) => {
      const raw = header[1].match(new RegExp("^" + key + ": *(.*)$", "m"))?.[1]?.trim() || "";
      if (raw.startsWith('"')) {
        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed === "string") return parsed;
        } catch { /* Keep text from other Markdown editors as written. */ }
      }
      return raw.replace(/^'(.*)'$/, "$1");
    };
    const date = get("publishedAt");
    if (get("title")) {
      return newDraft({
        slug, title: get("title"), summary: get("summary"),
        date: /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) ? date : "",
        body: body.slice(header[0].length),
      });
    }
  }
  const title = body.match(/^# +([^\n]+)(?:\n\n?|$)/);
  if (title) body = body.slice(title[0].length);
  return newDraft({ slug, title: title?.[1] || slug.replaceAll("-", " "), body });
}
