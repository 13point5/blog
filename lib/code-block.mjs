// Shiki runs during the build. Leave only the colour changes, line numbers
// and controls in the document so a long experiment log stays cheap to parse.
function control(tagName, className, value, attrs = {}) {
  return {
    type: "element", tagName,
    properties: {className, ...attrs},
    children: [{type: "text", value}],
  };
}

export const codeBlock = {
  name: "code-block",
  root(node) {
    const pre = node.children[0];
    const code = pre?.children[0];
    if (pre?.tagName !== "pre" || code?.tagName !== "code") return;
    const raw = this.options.meta?.__raw || "";
    const title = raw.match(/title="([^"]+)"/)?.[1];
    const height = raw.match(/maxHeight="?(\d+)px/)?.[1];
    const lang = this.options.lang;
    const label = title || (lang === "text" ? "Plain text" : lang);
    const actions = [control("span", "code-title", label)];
    if (height) {
      pre.properties.style += ";max-height:" + height + "px";
      actions.push(control("button", "expand-code", "Expand", {"aria-expanded": "false"}));
    }
    actions.push(control("button", "copy-code", "Copy", {"aria-live": "polite"}));
    if (raw.includes("showLineNumbers")) {
      pre.properties["data-numbers"] = "";
    } else {
      // The code element already preserves whitespace and inherits the default
      // foreground colours. Keep the original line breaks for copying.
      const inherited = pre.properties.style.toLowerCase();
      code.children = code.children.flatMap(line => {
        if (line.tagName !== "span") return line;
        return line.children.flatMap(token => {
          const style = token.properties?.style?.toLowerCase();
          if (token.tagName === "span" && (!style || inherited.includes(style))) return token.children;
          return token;
        });
      });
    }
    node.children = [{
      type: "element", tagName: "div", properties: {className: "code-block"},
      children: [
        {type: "element", tagName: "div", properties: {className: "code-tools"}, children: actions},
        pre,
      ],
    }];
  },
};
