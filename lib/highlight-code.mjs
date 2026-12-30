/** @type {import('rehype-pretty-code').Options} */
export const prettyCodeOptions = {
  theme: {
    dark: "github-dark",
    light: "github-light",
  },
  keepBackground: false,
  defaultLang: "plaintext",
  bypassInlineCode: true, // Don't process inline code (single backticks)
  transformers: [
    {
      pre(node) {
        node.properties["class"] =
          "no-scrollbar min-w-0 overflow-x-auto outline-none !bg-transparent";
      },
      code(node) {
        if (node.tagName === "code") {
          // Store raw code for copy button
          node.properties["__raw__"] = this.source;
          // Line numbers added by rehype plugin when showLineNumbers in meta
        }
      },
      line(node) {
        node.properties["data-line"] = "";
      },
    },
  ],
};
