import {
  IconBrandCpp, IconBrandCSharp, IconBrandCss3, IconBrandDocker,
  IconBrandGit, IconBrandGolang, IconBrandGraphql, IconBrandHtml5,
  IconBrandJavascript, IconBrandKotlin, IconBrandMongodb, IconBrandMysql,
  IconBrandPhp, IconBrandPowershell, IconBrandPython, IconBrandReact,
  IconBrandRust, IconBrandSass, IconBrandSwift, IconBrandTypescript,
  IconCode, IconDatabase, IconFileSettings, IconFileTypeXml, IconJson,
  IconMarkdown, IconTerminal2,
} from "@tabler/icons-react";

// Render SVGs with the article so code titles don't depend on a CDN or icon font.
const icons: Record<string, typeof IconCode> = {
  js: IconBrandJavascript, javascript: IconBrandJavascript,
  ts: IconBrandTypescript, typescript: IconBrandTypescript,
  jsx: IconBrandReact, tsx: IconBrandReact,
  html: IconBrandHtml5, css: IconBrandCss3, sass: IconBrandSass, scss: IconBrandSass,
  json: IconJson, jsonc: IconJson, xml: IconFileTypeXml,
  yaml: IconFileSettings, yml: IconFileSettings, toml: IconFileSettings,
  md: IconMarkdown, mdx: IconMarkdown, markdown: IconMarkdown,
  python: IconBrandPython, py: IconBrandPython, rust: IconBrandRust, rs: IconBrandRust,
  go: IconBrandGolang, kotlin: IconBrandKotlin, kt: IconBrandKotlin, swift: IconBrandSwift,
  cpp: IconBrandCpp, "c++": IconBrandCpp, csharp: IconBrandCSharp, cs: IconBrandCSharp,
  php: IconBrandPhp, bash: IconTerminal2, sh: IconTerminal2, zsh: IconTerminal2,
  shell: IconTerminal2, terminal: IconTerminal2, powershell: IconBrandPowershell,
  ps1: IconBrandPowershell, mysql: IconBrandMysql, mongodb: IconBrandMongodb,
  sql: IconDatabase, postgresql: IconDatabase, postgres: IconDatabase, redis: IconDatabase,
  docker: IconBrandDocker, dockerfile: IconBrandDocker, git: IconBrandGit,
  graphql: IconBrandGraphql, gql: IconBrandGraphql,
};

export function getIconForLanguageExtension(language: string) {
  if (["text", "plaintext", "txt"].includes(language)) return null;
  const Icon = icons[language] ?? IconCode;
  return <Icon size={16} stroke={1.65} aria-hidden />;
}
