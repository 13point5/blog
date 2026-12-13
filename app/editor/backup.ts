import { listDrafts, restoreDrafts } from "./drafts";

type Snapshot = { version: string; date?: string; drafts: unknown[] };

const errors: Record<number, string> = {
  401: "Check your writing key.",
  404: "Vercel Blob isn’t configured for this deployment.",
  409: "Another device changed the backup. Review it before trying again.",
  413: "Backups are limited to 3 MB. Export larger drafts as Markdown.",
};

async function request(key: string, method = "GET", payload?: object, signal?: AbortSignal) {
  const response = await fetch("/api/drafts", {
    method, cache: "no-store", redirect: "error", signal,
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) throw Error(errors[response.status] || "Couldn’t reach the backup. Try again.");
  return response.json();
}

export function enableBackups(shelf: HTMLDialogElement, refresh: () => void) {
  const panel = shelf.querySelector<HTMLDetailsElement>("#backup")!;
  const key = panel.querySelector("input")!;
  const status = panel.querySelector<HTMLElement>("[role=status]")!;
  const buttons = panel.querySelectorAll("button");
  let task: AbortController | undefined;

  shelf.addEventListener("close", () => {
    task?.abort();
    key.value = "";
    panel.open = false;
    status.textContent = "";
  });
  for (const button of buttons) button.onclick = async () => {
    if (!key.reportValidity()) return;
    task = new AbortController();
    const signal = task.signal;
    const secret = key.value.trim();
    buttons.forEach(b => b.disabled = true);
    status.textContent = "Checking the backup…";
    try {
      const snapshot: Snapshot = await request(secret, "GET", undefined, signal);
      const {version, date, drafts} = snapshot;
      const description = drafts.length + (drafts.length === 1 ? " draft" : " drafts") +
        (date ? " from " + new Date(date).toLocaleString() : "");
      if (button.value === "save") {
        const local = listDrafts(localStorage);
        if (!local.length) {
          status.textContent = "There are no local drafts to back up.";
          return;
        }
        if (version && !confirm("Replace the private backup of " + description + " with all drafts from this browser?")) {
          status.textContent = "Backup unchanged.";
          return;
        }
        await request(secret, "PUT", {drafts: local, version}, signal);
        status.textContent = "All drafts from this browser are backed up in Vercel Blob.";
      } else if (!version) {
        status.textContent = "No backup yet.";
      } else if (button.value === "restore") {
        const count = restoreDrafts(localStorage, drafts);
        refresh();
        status.textContent = count ? "Restored " + count + (count === 1 ? " draft." : " drafts.") : "All drafts are already here.";
      } else if (confirm("Delete the private backup of " + description + "? Local drafts will stay in this browser.")) {
        await request(secret, "DELETE", {version}, signal);
        status.textContent = "Private backup deleted.";
      } else status.textContent = "Backup unchanged.";
    } catch (error) {
      if (signal.aborted) return;
      refresh();
      status.textContent = error instanceof DOMException
        ? "Browser storage is full or blocked. Export drafts before clearing space."
        : error instanceof Error ? error.message : "Couldn’t access the backup.";
    } finally {
      key.value = "";
      buttons.forEach(b => b.disabled = false);
    }
  };
}
