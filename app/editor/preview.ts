import DOMPurify from "dompurify";
import { Marked } from "marked";

function escape(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// An imported draft is text. Do not run embedded HTML or load remote images.
const markdown = new Marked({
  renderer: {
    html: ({text}) => escape(text),
    image: ({text}) => "<em>[" + escape(text || "Image") + "]</em>",
    heading({depth, tokens}) {
      const level = Math.max(2, depth);
      return "<h" + level + ">" + this.parser.parseInline(tokens) + "</h" + level + ">";
    },
  },
});

export function preview(source: string) {
  const html = markdown.parse(source, {async: false});
  const content = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ["p","h2","h3","h4","h5","h6","ul","ol","li","strong","em","del","pre","code",
      "a","blockquote","table","thead","tbody","th","tr","td","hr","br"],
    ALLOWED_ATTR: ["href","title","start"],
    ALLOW_DATA_ATTR: false,
  });
  if (!content) throw Error("Failed to sanitize draft");
  for (const link of content.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (!["http:", "https:", "mailto:"].includes(link.protocol)) {
      link.removeAttribute("href");
    } else {
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
    }
  }
  return content;
}
