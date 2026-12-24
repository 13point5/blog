import Link from "next/link";
import Image from "next/image";
import { MDXRemote } from "next-mdx-remote/rsc";
import React from "react";
import { Tweet } from "react-tweet";
import { TweetGallery } from "./tweet-gallery";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import rehypePrettyCode from "rehype-pretty-code";
import type { Options } from "rehype-pretty-code";
import { rehypeCodeMaxHeight } from "@/lib/rehype-code-max-height";
import { CopyButton } from "@/components/ui/copy-button";
import { ImageGallery } from "@/components/ui/image-gallery";
import { ImageWithFullscreen } from "@/components/ui/image-with-fullscreen";
import * as Pixel from "@/app/pixel/content";
import { getIconForLanguageExtension } from "@/components/language-icons";

function CustomLink({
  href = "",
  className,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const linkClassName = className
    ? `link-default ${className}`
    : "link-default";

  if (href.startsWith("/")) {
    return (
      <Link href={href} className={linkClassName} {...props}>
        {children}
      </Link>
    );
  }

  if (href.startsWith("#")) {
    return (
      <a href={href} className={linkClassName} {...props}>
        {children}
      </a>
    );
  }

  return (
    <a
      href={href}
      className={linkClassName}
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    >
      {children}
    </a>
  );
}

function resolveImageDimension(
  value: React.ComponentProps<typeof Image>["width"] | undefined,
  fallback: number,
) {
  if (typeof value === "number" && value > 0) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return fallback;
}

function RoundedImage({
  className,
  width,
  height,
  alt,
  style,
  fullWidth,
  ...props
}: React.ComponentProps<typeof Image> & { fullWidth?: boolean }) {
  const resolvedWidth = resolveImageDimension(width, 1200);
  const resolvedHeight = resolveImageDimension(height, 800);
  const isFullWidth = fullWidth ?? true;
  const mergedClassName = className
    ? `rounded-md block mx-auto ${isFullWidth ? "w-full" : ""} ${className}`
    : `rounded-md block mx-auto ${isFullWidth ? "w-full" : ""}`;
  const mergedStyle: React.CSSProperties = {
    maxWidth: "100%",
    width: typeof style?.width !== "undefined" ? style.width : resolvedWidth,
    height: typeof style?.height !== "undefined" ? style.height : "auto",
    ...style,
    ...(isFullWidth && { width: "100%" }),
  };

  return (
    <ImageWithFullscreen
      src={String(props.src ?? "")}
      alt={alt ?? ""}
      caption={typeof props.title === "string" ? props.title : undefined}
      width={resolvedWidth}
      height={resolvedHeight}
      showBorder={true}
      fullWidth={fullWidth ?? true}
      className={className}
    >
      <Image
        {...props}
        alt={alt ?? ""}
        width={resolvedWidth}
        height={resolvedHeight}
        className={mergedClassName}
        style={mergedStyle}
      />
    </ImageWithFullscreen>
  );
}

function slugify(str: string) {
  return str
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/&/g, "-and-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}

const headingStyles: Record<number, string> = {
  1: "text-[1.75rem] sm:text-3xl leading-tight mb-4 mt-12 text-foreground",
  2: "text-2xl leading-tight mb-3 mt-10 text-foreground",
  3: "text-xl leading-snug mb-2 mt-8 text-foreground",
  4: "text-lg mb-2 mt-6 text-foreground",
  5: "text-base mb-2 mt-5 text-foreground",
  6: "text-sm mb-2 mt-5 text-foreground",
};

function createHeading(level: number) {
  const Heading = ({ children }: { children: React.ReactNode }) => {
    const slug = slugify(String(children));
    return React.createElement(
      `h${level}`,
      { id: slug, className: headingStyles[level] },
      [
        React.createElement("a", {
          href: `#${slug}`,
          key: `link-${slug}`,
          className: "anchor",
        }),
      ],
      children,
    );
  };

  Heading.displayName = `Heading${level}`;
  return Heading;
}

// Code component that handles both inline code and code blocks
function Code({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  "data-language"?: string;
  "data-line-numbers"?: string;
  __raw__?: string;
}) {
  // Check if this is a code block processed by rehype-pretty-code
  // Code blocks will have data-line-numbers or data-language attributes
  const dataLineNumbers = (props as Record<string, unknown>)[
    "data-line-numbers"
  ];
  const dataLanguage = (props as Record<string, unknown>)["data-language"];
  const rawCode = (props as { __raw__?: string }).__raw__;

  const isCodeBlock =
    dataLineNumbers !== undefined ||
    dataLanguage !== undefined ||
    rawCode !== undefined;

  // Inline code - no rehype-pretty-code attributes
  if (!isCodeBlock) {
    return (
      <code className="bg-accent px-1.5 py-0.5 text-[0.9em] font-mono text-foreground">
        {children}
      </code>
    );
  }

  // Code block - rehype-pretty-code will handle the syntax highlighting
  return (
    <>
      {rawCode && <CopyButton value={rawCode} />}
      <code className={className} {...props}>
        {children}
      </code>
    </>
  );
}

// Figure component for code blocks
function Figure({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  // Check if this is a code block figure from rehype-pretty-code
  const dataAttr = (props as Record<string, unknown>)[
    "data-rehype-pretty-code-figure"
  ];
  if (dataAttr !== undefined) {
    return (
      <figure className={`group/code ${className || ""}`} {...props}>
        {children}
      </figure>
    );
  }
  return (
    <figure className={className} {...props}>
      {children}
    </figure>
  );
}

// Figcaption for code block titles
function Figcaption({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & { "data-language"?: string }) {
  const language = props["data-language"];
  const icon = language ? getIconForLanguageExtension(language) : null;

  return (
    <figcaption
      className={`flex items-center gap-2 ${className || ""}`}
      {...props}
    >
      {icon}
      {children}
    </figcaption>
  );
}

// Pre component for code blocks
function Pre({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLPreElement>) {
  const hasMaxHeight = typeof className === "string" && className.includes("max-h-scroll");
  const scrollbarClass = hasMaxHeight ? "" : "no-scrollbar";
  return (
    <pre className={`${scrollbarClass} ${className || ""}`.trim()} {...props}>
      {children}
    </pre>
  );
}

const components = {
  Tweet: ({ id }: { id: string }) => (
    <div className="flex w-fit justify-center [&>div]:max-w-[400px]">
      <Tweet id={id} />
    </div>
  ),
  TweetGallery: ({
    ids,
    width,
    height,
  }: {
    ids: string;
    width?: string;
    height?: string;
  }) => <TweetGallery ids={ids} width={width} height={height} />,
  ImageGallery,
  BugHunt: Pixel.BugHunt,
  Callout: Pixel.Callout,
  CodeSteps: Pixel.CodeSteps,
  CodeTabs: Pixel.CodeTabs,
  Cube: ({ reward }: { reward?: boolean }) => (
    <div className="fig px-box p-4 sm:p-5">
      <Pixel.Cube reward={reward} />
    </div>
  ),
  Dialogue: Pixel.Dialogue,
  LeanCalculator: Pixel.LeanCalculator,
  PartialScores: Pixel.PartialScores,
  QuestLog: Pixel.QuestLog,
  Quiz: Pixel.Quiz,
  Secret: Pixel.Secret,
  StairLearner: Pixel.StairLearner,
  Terminal: Pixel.Terminal,
  img: ({
    src,
    alt,
    title,
  }: {
    src?: string;
    alt?: string;
    title?: string;
  }) => (
    <ImageWithFullscreen
      src={src ?? ""}
      alt={alt ?? ""}
      caption={title}
    />
  ),
  h1: createHeading(1),
  h2: createHeading(2),
  h3: createHeading(3),
  h4: createHeading(4),
  h5: createHeading(5),
  h6: createHeading(6),
  Image: RoundedImage,
  a: CustomLink,
  code: Code,
  pre: Pre,
  figure: Figure,
  figcaption: Figcaption,
  blockquote: ({ children }: { children: React.ReactNode }) => (
    <blockquote className="border-l-[6px] border-[var(--lantern)] bg-accent/60 pl-4 pr-3 py-2 text-foreground my-6 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      {children}
    </blockquote>
  ),
  ul: ({ children }: { children: React.ReactNode }) => (
    <ul className="ml-6 text-foreground mb-4 space-y-2 [&:has(input[type=checkbox])]:list-none list-disc">
      {children}
    </ul>
  ),
  ol: ({ children }: { children: React.ReactNode }) => (
    <ol className="list-decimal ml-6 text-foreground mb-4 space-y-2">
      {children}
    </ol>
  ),
  li: ({ children }: { children: React.ReactNode }) => (
    <li className="leading-relaxed">{children}</li>
  ),
  p: ({ children }: { children: React.ReactNode }) => (
    <p className="text-foreground leading-relaxed mb-4">{children}</p>
  ),
  strong: ({ children }: { children: React.ReactNode }) => (
    <strong className="text-foreground font-semibold">{children}</strong>
  ),
  hr: Pixel.Rule,
  table: ({ children }: { children: React.ReactNode }) => (
    <div className="px-box overflow-x-auto !my-7">
      <table className="min-w-full">{children}</table>
    </div>
  ),
  thead: ({ children }: { children: React.ReactNode }) => (
    <thead className="bg-accent border-b border-border">{children}</thead>
  ),
  tbody: ({ children }: { children: React.ReactNode }) => (
    <tbody className="divide-y divide-border">{children}</tbody>
  ),
  th: ({ children }: { children: React.ReactNode }) => (
    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground border-r border-border last:border-r-0">
      {children}
    </th>
  ),
  td: ({ children }: { children: React.ReactNode }) => (
    <td className="px-4 py-3 text-sm text-foreground border-r border-border last:border-r-0">
      {children}
    </td>
  ),
  input: ({
    type,
    checked,
    disabled,
  }: {
    type?: string;
    checked?: boolean;
    disabled?: boolean;
  }) => {
    if (type === "checkbox") {
      return (
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          readOnly
          className="mr-2 accent-foreground"
        />
      );
    }
    return <input type={type} />;
  },
};

// Rehype Pretty Code options
const rehypePrettyCodeOptions: Options = {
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
            [rehypePrettyCode, rehypePrettyCodeOptions],
            rehypeCodeMaxHeight,
          ],
        },
      }}
      components={components}
    />
  );
}
