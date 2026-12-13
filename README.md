# Sriraam’s blog

A static Astro blog with an MDX reader and a small top-down game at `/explore`. The writing and the game share one collection of posts.

## Run locally

Use Node 22.18+ and pnpm 11. The site builds to plain HTML in `dist/`. The library uses Preact. Reading and navigation work without loading the game.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:4321](http://localhost:4321). Run `pnpm check`, `pnpm test`, and `pnpm build` to check the site. Run `pnpm verify` after the build to check that readers get plain HTML and that compressed charts match the original pixels. Run `pnpm start` to serve the production build.

## Reading performance

Astro generates the reading pages ahead of time. The first essay link can prefetch its HTML, and Vercel lets the browser reuse that response for two minutes. The game and editor load on their own routes. The article waits until you approach the footer to load the castle.

| Cold visit | Largest contentful paint, Next.js → Astro | Transferred, Next.js → Astro |
| --- | ---: | ---: |
| Home | 448 → 324 ms | 490 → 114 KiB |
| My first Vibe RL experience | 2,648 → 448 ms | 1,278 → 98 KiB |

These are medians of five local production runs per page against the previous Next.js build (`6baab35`). Each run used a fresh Chromium profile at 390 × 844, 4× CPU slowdown, 80 ms latency and a 4 Mbps connection. Transfer includes completed requests through 1.6 seconds after load, including prefetches. Actual speeds depend on the device, network and host.

## Write a draft

Open [the writing desk](http://localhost:4321/write/) or go to `/write/` on your deployment. After the first visit, Pip’s menu has a Writing desk shortcut in that browser. Start with an empty page or select one of the public notes. Use the toolbar for Markdown, Preview to read, and Drafts to switch files.

- Drafts autosave locally. Ctrl / ⌘ S saves immediately. The editor is public. Visitors see their own local drafts. Anyone using the same browser profile on the same site can read its drafts.
- Browser storage belongs to one origin. Different Vercel preview URLs have separate storage. Choose a stable URL and export backups before changing devices, clearing site data, or closing a private window.
- **Export** downloads a Markdown file with `draft: true`. **Drafts → Import Markdown** opens a copy. The preview treats HTML and MDX as text and shows image descriptions without contacting external servers. Review the source before publishing.
- HTML, metadata and article lists are generated at build time. The writing desk is an editor only. Saving a draft never pushes to GitHub or triggers a deployment.

### Optional private backup on Vercel

Local drafts need no account. For one shared, owner-only backup across your computers, use a private [Vercel Blob](https://vercel.com/docs/vercel-blob) store connected to this project.

1. In Vercel Storage, create a **private** Blob store and connect it to the desired environment. The connection supplies `BLOB_READ_WRITE_TOKEN`.
2. Add `DRAFTS_SECRET` in the same environment. Generate a random value with `openssl rand -hex 32` and keep it in your password manager. Both variables are server-only. Keep them out of Git, use only trusted deployments and never prefix them with `PUBLIC_`.
3. Redeploy. Open **Drafts → Private Vercel backup** on that deployment. Enter your writing key (`DRAFTS_SECRET`) to back up, restore, or delete the backup. The Blob token belongs only on the server.

Back up replaces one snapshot of all local drafts, up to 3 MB. You’ll be asked before replacing an existing backup. Restoring adds copies and skips identical drafts. Local edits and deletes never sync automatically. The editor clears the key after each action. The [Vercel function](api/drafts.js) is disabled if its credentials are missing. Static mirrors and `pnpm dev` use browser storage only. A local integration test with real storage requires `vercel dev` and an isolated development store.

## Publish a post

When ready to publish an export, review its date and remove `draft: true`. Add a Markdown (`.md`) or MDX (`.mdx`) file to [app/blog/posts](app/blog/posts). Its filename becomes the URL. Use `draft: true` to exclude a file from all public pages. Anyone with repository access can still read committed files.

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
- For a chart in MDX, put the file in `public/images/blog/<slug>/`. Include its original width and height so a jump to a section stays in place as images load. The build makes lossless WebP copies of PNG charts and keeps their original URLs working.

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

- The introduction lives in [app/pages/index.astro](app/pages/index.astro) and the longer biography in [content/bio.mdx](content/bio.mdx).
- [content/notes.ts](content/notes.ts) holds short public previews. Publishing `gdpx.mdx` or `rl-data-quality.mdx` automatically replaces its matching note with the new post. Keep private drafts outside the public project.
- [app/styles/base.css](app/styles/base.css) handles the landscape and index. Article layout and Contents live in [reading.css](app/styles/reading.css).
- [app/pixel](app/pixel) draws the owl, objects, castle, and landscape from pixel grids. Share cards reuse this drawing code and the Newsreader typeface in [app/og](app/og) at build time.

## The Wandering Library

Walk with WASD, the arrow keys, the touch pad, or a click on the floor. Tap a glint or press E nearby to interact. Press Space or Cast to use the wand. At the foot of the stairs, the spell turns them toward the opposite doorway. The journal has shortcuts for destinations outside a phone’s view.

The [room artwork](app/explore/art) uses a 384 × 256 pixel grid. The renderer caches the masonry, shelves, and other stationary objects, then draws the animated flames, stairs, spells, and characters. Edit [characters.ts](app/explore/art/characters.ts) to change the student’s walk cycle or [icons.ts](app/pixel/icons.ts) to change Pip on the blog and in the game.

The map and walkable areas live in [map.ts](app/explore/map.ts). [world.ts](app/explore/world.ts) handles movement, spells, and the camera. [game-card.tsx](app/explore/game-card.tsx) holds Pip’s dialogue and the puzzles. The game stores progress in the current browser under `sriraam.library.v1`. Finishing the quest reveals a library card with a Play again option. Visit the desk again to get a writing prompt from the mirror. Following it opens a blank sheet. Your previous drafts stay in Drafts.
