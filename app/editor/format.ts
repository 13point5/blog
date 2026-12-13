// Mark the selected words, or select a useful placeholder for the next keystroke.
export function format(body: string, start: number, end: number, action: string) {
  const text = body.slice(start, end);
  let insert = "", offset = 0, length = 0;
  if (["heading", "quote", "list"].includes(action)) {
    const prefix = action === "heading" ? "## " : action === "quote" ? "> " : "- ";
    start = body.slice(0, start).lastIndexOf("\n") + 1;
    const value = body.slice(start, end) || (action === "heading" ? "Heading" : "Text");
    const lines = value.split("\n");
    const remove = lines.every(line => line.startsWith(prefix));
    insert = lines.map(line => remove ? line.slice(prefix.length) : prefix + line).join("\n");
    offset = remove ? 0 : prefix.length;
    length = insert.length - offset;
  } else if (action === "link") {
    const label = text || "Link";
    insert = "[" + label + "](https://)";
    offset = text ? label.length + 3 : 1;
    length = text ? 8 : label.length;
  } else {
    const value = text || (action === "code" ? "code" : "text");
    const tick = "\u0060";
    const code = action === "code";
    const fence = code && value.includes("\n");
    const mark = code ? tick.repeat(fence ? 3 : 1) : action === "bold" ? "**" : "*";
    const left = fence ? mark + "\n" : mark;
    const right = fence ? "\n" + mark : mark;
    const remove = start >= left.length && body.slice(start - left.length, start) === left &&
      body.slice(end, end + right.length) === right;
    if (remove) {
      start -= left.length;
      end += right.length;
    }
    insert = remove ? value : left + value + right;
    offset = remove ? 0 : left.length;
    length = value.length;
  }
  return { start, end, insert, from: start + offset, to: start + offset + length };
}
