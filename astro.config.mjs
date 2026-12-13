import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import preact from "@astrojs/preact";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { articleHeadings } from "./lib/article-headings.ts";

export default defineConfig({
  srcDir: "./app",
  site: process.env.SITE_ORIGIN || "https://www.sriraam.me",
  integrations: [mdx(), preact()],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [articleHeadings, rehypeKatex],
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      transformers: [{
        name: "code-captions",
        root(node) {
          const pre = node.children[0];
          if (!pre || pre.tagName !== "pre") return;
          const label = (tagName, className, value, attrs = {}) => ({
            type: "element", tagName, properties: { className, ...attrs },
            children: [{ type: "text", value }],
          });
          const actions = [label("span", "code-title", pre.properties["data-title"])];
          if (pre.properties.style?.includes("max-height")) {
            actions.push(label("button", "expand-code", "Expand", {"aria-expanded": "false"}));
          }
          actions.push(label("button", "copy-code", "Copy", {"aria-live": "polite"}));
          node.children = [{
            type: "element", tagName: "div", properties: {className: "code-block"},
            children: [{type:"element", tagName:"div", properties: {className: "code-tools"}, children: actions}, pre]
          }];
        },
        pre(node) {
          const raw = this.options.meta?.__raw || "";
          const title = raw.match(/title="([^"]+)"/)?.[1];
          const height = raw.match(/maxHeight="?(\d+)px/)?.[1];
          const lang = this.options.lang;
          node.properties["data-title"] = title || (lang === "text" ? "Plain text" : lang);
          if (height) node.properties.style += ";max-height:" + height + "px";
          if (raw.includes("showLineNumbers")) node.properties["data-numbers"] = "";
        },
      }],
    },
  },
  prefetch: { prefetchAll: false, defaultStrategy: "hover" },
  build: { inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
