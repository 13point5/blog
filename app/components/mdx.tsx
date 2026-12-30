import { MDXRemote } from "next-mdx-remote/rsc";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import rehypePrettyCode from "rehype-pretty-code";
import { rehypeCodeMaxHeight } from "@/lib/rehype-code-max-height";
import { components } from "@/mdx-components";
import { prettyCodeOptions } from "@/lib/highlight-code.mjs";

export function CustomMDX(props: { source: string }) {
  return (
    <MDXRemote
      source={props.source}
      options={{
        blockJS: false,
        mdxOptions: {
          remarkPlugins: [remarkGfm, remarkMath],
          rehypePlugins: [
            rehypeKatex,
            [rehypePrettyCode, prettyCodeOptions],
            rehypeCodeMaxHeight,
          ],
        },
      }}
      components={components}
    />
  );
}
