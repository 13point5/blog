# Sriraam’s blog

A Next.js blog with an MDX reader and a small top-down game at `/explore`. The writing and the game share one collection of posts.

## Run locally

Use pnpm 8 for the existing lockfile. Node 22.18+ can also run the TypeScript regression tests without a separate transpiler.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Run `pnpm lint`, `pnpm test`, and `pnpm build` to check the site. Run `pnpm start` to serve the production build.

## Publish a post

Add an MDX file to [app/blog/posts](app/blog/posts). Its filename becomes the URL. Every MDX file in that folder is public in the next build.

```mdx
---
title: "A new essay"
publishedAt: "2026-12-12"
author: "Sriraam Raja"
summary: "One sentence for the writing index."
---

The opening paragraphs go here.

## First section

### A detail
```

- Use one line per frontmatter field and a date in `YYYY-MM-DD` format.
- The title is the page heading. Markdown headings populate Contents. Existing posts that start with `#` work too.
- For a chart, put the file in `public/images/blog/<slug>/`. Include its original width and height so a jump to a section stays in place as images load.

```mdx
<Image
  src="/images/blog/vibe-rl/run-0.png"
  width={1932}
  height={1544}
  alt="Overview of the first training run"
  title="First RL run on the Prime Lab"
/>
```

The five newest posts appear on the homepage. Every post appears in Writing, the library shelves, and the sitemap. Each article gets a share image. The reader supports GitHub-flavored Markdown, KaTeX, highlighted code, and manually browsable galleries.

## Edit the homepage

- The introduction lives in [app/page.tsx](app/page.tsx) and the longer biography in [content/bio.mdx](content/bio.mdx).
- [content/notes.ts](content/notes.ts) holds short public previews. Publishing `gdpx.mdx` or `rl-data-quality.mdx` automatically replaces its matching note with the new post. Keep private drafts outside the public project.
- [app/site.css](app/site.css) handles the landscape and index. Article layout and Contents live in [reading.css](app/blog/%5Bslug%5D/reading.css).
- The share images use a static Newsreader instance at weight 500 and optical size 60 plus a JPEG of the daylight scene. These files are in [app/og](app/og) for Next’s image renderer.

## The Wandering Library

Walk with WASD, the arrow keys, the touch pad, or a click on the floor. Tap a glint or press E nearby to interact. Press Space or Cast to use the wand. At the foot of the stairs, the spell turns them toward the opposite doorway. The journal has shortcuts for destinations outside a phone’s view.

The map and walkable areas live in [map.ts](app/explore/map.ts). [world.ts](app/explore/world.ts) handles movement, spells, and the camera. [game-card.tsx](app/explore/game-card.tsx) holds Pip’s dialogue and the puzzles. The game stores progress in the current browser under `sriraam.library.v1`. Finishing the quest reveals a library card with a Play again option.
