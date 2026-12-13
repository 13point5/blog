import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import preact from "@astrojs/preact";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { articleHeadings } from "./lib/article-headings.ts";
import { visit, EXIT } from "unist-util-visit";
import { codeBlock } from "./lib/code-block.mjs";

// Readers only download equation styles for articles that render math.
function mathStyles() {
  return (tree, file) => {
    visit(tree, {type: "element", tagName: "span"}, node => {
      if (node.properties.className?.includes("katex")) {
        file.data.astro.frontmatter.hasMath = true;
        return EXIT;
      }
    });
  };
}

const plugins = {
  remarkPlugins: [remarkMath],
  rehypePlugins: [articleHeadings, rehypeKatex, mathStyles],
};

export default defineConfig({
  srcDir: "./app",
  site: process.env.SITE_ORIGIN || "https://www.sriraam.me",
  markdown: {
    processor: unified(plugins),
    shikiConfig: {
      themes: {light: "github-light-default", dark: "github-dark-default"},
      transformers: [codeBlock],
    },
  },
  integrations: [mdx(plugins), preact()],
  prefetch: {defaultStrategy: "hover"},
  build: {inlineStylesheets: "always"},
  devToolbar: {enabled: false},
});
