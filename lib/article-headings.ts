import type { Root } from "hast";
import { toString } from "hast-util-to-string";
import { visit } from "unist-util-visit";

export type Section = {
  id: string;
  title: string;
  depth: number;
};

// Keep the existing fragments for published headings. Reserve the page landmarks
// and disambiguate titles repeated in another part of the same article.
function slugify(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/&/g, "-and-")
    .replace(/[^\p{Letter}\p{Mark}\p{Number}_-]+/gu, "")
    .replace(/-+/g, "-");
}

export function articleHeadings(sections: Section[] = []) {
  return (tree: Root) => {
    const used = new Set(["main", "top", "contents", "outline-title", "owl-note", "type-menu"]);
    const levels: number[] = [];
    visit(tree, "element", (node) => {
      if (!/^h[1-6]$/.test(node.tagName) || node.properties.id === "footnote-label") return;
      const title = toString(node).trim();
      if (!title) return;

      const level = Number(node.tagName[1]);
      // Keep the outline continuous when an author skips a Markdown level.
      while (levels.length && levels[levels.length - 1] >= level) levels.pop();
      const depth = levels.length;
      levels.push(level);
      const base = String(node.properties.id || slugify(title) || "section");
      let id = base;
      for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
      used.add(id);
      node.properties.id = id;
      // The article title is the only h1, even in posts written with # headings.
      node.tagName = `h${Math.min(6, depth + 2)}`;
      sections.push({ id, title, depth });
    });
  };
}
