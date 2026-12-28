# Artwork direction — 28 December 2026

The user wants simple ink or pencil artwork for a blog, with barely any text.
Text and arrows are excluded by default. Some more detailed sketches are welcome;
minimal does not mean an empty geometric icon or a ban on all shading.

This is a **new direction draft**, not an approved training recipe. The paused v5
run, its prompts, hashes, measurements, failed calibration and user votes remain
intact. No generation, judging or optimizer calls were made for this draft.

## References actually reviewed

User-supplied board: [Art on Pinterest](https://www.pinterest.com/albharath1305/art/)
([original link](https://pin.it/pE4eXgZlr)). The public board reports **146 pins**.
Its initial public feed exposed **25 images**, all of which were inspected
individually. Loading the next page returned HTTP 403, including one bounded
retry using the same anonymous session and the feed's original options. Browser
and research-tool access also failed. **121 pins have not been reviewed.**

The local source manifest, unmodified downloaded thumbnails, page metadata and
access results are in `art-runs/pinterest-minimal-review-20261228/`. Numbers below
refer to that manifest, not board rankings. This catalogue records our visual
observations, not user-assigned quality labels.

| Image | Visible reference | Useful observation |
|---|---|---|
| 001 | Small framed colour paintings | Craft/photography; not an ink or pencil style reference. |
| 002 | Whimsical wizard on a broom with a tower and storm cloud | Irregular pen contours, expressive pose, selected dark marks; playful rather than polished vector geometry. |
| 003 | Fine-line café frontage, tables and chairs | Economical architectural contours and whitespace. Branding/menu text is **not** a requirement to copy. |
| 004 | Sparse colour sketchbook spreads | Large areas of empty paper and isolated subjects; adjacent composition reference, not the main monochrome treatment. |
| 005 | Bead-made photo frames | Craft/photography; outside the requested drawing style. |
| 006 | Painted cartoon duck portrait | Painted colour treatment; outside the requested pen/pencil subset. |
| 007 | Dense illustrated Paris map | Detailed pen architecture; map labels and high density are not the default artwork target. |
| 008 | Four animal characters singing | Loose pencil texture, expressive animals, selective dark accents. No need to copy the composition or musical marks. |
| 009 | Chair, arched window and leafy pot | Strong minimal reference: thin lines, quiet grouping, almost no shading, generous empty paper. |
| 010 | Painted clouds and treetops | Painting demonstration; outside the requested drawing style. |
| 011 | Highly detailed architectural drawing with glowing windows | Evidence that architectural detail can be welcome; not evidence to make every brief elaborate. |
| 012 | A row of coloured crayons | Colour graphic with branding; not a primary ink/pencil reference. |
| 013 | Armchair, floor lamp, small table and flowers | Compact room vignette, fine imperfect outlines, sparse context. Promotional text outside the art is not desired content. |
| 014 | Pixel cat strips | Pixel art; explicitly outside the current direction. |
| 015 | Pixel frog game card | Pixel art and large text; explicitly outside the current direction. |
| 016 | Writing desk, lamp, padded stool and books | Restrained pencil-like hatching and furniture detail; light shading can coexist with a simple composition. |
| 017 | Dark bear hugging a light bear | Adjacent silhouette reference: readable gesture and negative space. Not a mandate for broad black fills. |
| 018 | Red scarf with visible drawn texture | Colour/textural reference; not the default monochrome treatment. |
| 019 | A miniature piano made from books | Craft/photography; outside the requested drawing style. |
| 020 | Two people with a guitar | Human warmth, loose ink, selective hatching and dark hair. No score or audio is reproduced. |
| 021 | A cat character in a furnished room | More detailed, lively pencil sketch; richer scenes may remain a minority, without becoming explanatory diagrams. |
| 022 | A wave curling into an open circle | Simple expressive motif, selective dark ink and lots of negative space. |
| 023 | Outdoor café table beneath an umbrella | Asymmetric composition, architectural fragment, economical hatching. Omit its sign lettering in new artwork. |
| 024 | Pixel frog sprite sheet | Pixel art; outside the current direction. |
| 025 | A dog holding a cup | Expressive everyday subject, very few lines, ample whitespace. Its heavier outline is an option, not the universal line weight. |

The strongest recurring traits in the relevant visible sketches are a clear
focal subject, personal or whimsical character, human line variation, empty
paper, and selective detail. Line weight varies. Light hatching and a few dark
accents are compatible with this direction. Cream or white space should feel
like paper around a drawing, not a compulsory enclosing card or infographic.

Existing blog sources (`lib/art/posts.mjs` and `lib/art/hogwarts.mjs`) supply
related books, owls, desks and castle motifs. Some existing blog art has arrows
or a sign; the user's latest no-arrow/minimal-text instruction takes precedence.
Reference images are for visual study only: do not copy their drawings, captions,
signatures or watermarks into training targets or publish this thumbnail cache.

## What changes in the briefs

- Write requests someone might actually make: one subject or a small scene in a
  short sentence. Stop specifying a long inventory of background props.
- Default to no visible words, letters, numbers, equations, logos, labels,
  captions, annotations or arrows. Books and screens may stay blank. Metadata
  alt text remains available but must not be drawn on the canvas.
- Let contour variation, posture, spacing and a few chosen marks carry the
  character. Allow light pencil shading where it helps; do not demand surface
  texture everywhere or reject a good sketch just for having hatching.
- Keep nontechnical artwork separate from diagrams. A telescope or computer is
  an object illustration here, not a labelled explanation of how it works.
- Keep occasional small scenes and architectural sketches. Do not turn the
  whole dataset into isolated icons or assume the least detailed candidate wins.

The separate `minimal_art_v6_draft.json` contains **32 original development
briefs, four per theme**: books, cafés, animals, flowers, desks, Hogwarts,
landscapes and scientific objects. Of these, 24 are focused subjects and eight
are small scenes. This mix is provisional, not a measured preference
distribution and not a replacement for the 384-row frozen dataset. These 32
briefs are for checking direction before expanding another training set.

Examples: “A sleepy owl leaning against a closed book.” “A teacup beside a rainy
window.” “A tiny cottage at the edge of a wide field.” “A telescope waiting
beside an open window.” Shared style/format instructions live separately, so the
subject prompts remain natural and short. “Tiny cottage” describes the subject
within a landscape, not pixel art or a small output resolution.

## Why the old outputs drifted

The v5 `normal_art.system_prompt(kind)` returns the same instructions for
illustrations and diagrams. Its JSON example contains a nonempty text label;
its prose teaches arrowheads, nodes, equations, axes, legends and connector
layout, then says illustration labels are merely optional. Several artwork
briefs also ask for lettering or multiple detailed background objects. This is
a concrete prompt mismatch, although its causal contribution has not been
isolated experimentally.

The new standalone `minimal_art_v6_system.txt` has an empty label list and an
art-only instruction set. It has not been wired into the trainer. A future
renderer gate must reject nonempty labels; visual review must also catch text
or arrows disguised as paths. An empty `labels` field alone cannot prove that
the image contains neither. The vector format can approximate light pencil
marks through strokes and opacity; this draft does not claim a raster pencil
texture capability.

## Human feedback and the next evaluation

One completed human development packet contains 20 answers. All four control
presentations passed, including the reversed repeat. On the 16 actual artwork
pairs, the reviewer chose **neither on 10, a side on five, and equal on one**.
Seven of eight pairs from the active distribution received “neither,” compared
with three of eight from the earlier explicit-simplicity development cohort.
This small packet and the user's written correction support revising the
direction. They do not establish a calibrated judge or a trained improvement.
Private vote events and notes stay private; no user identifier is published.

Keep prompt preference separate from drawing quality in the next round:

1. Let the user mark briefs they would actually use for the blog. Disliked
   subjects should not silently become negative examples of drawing quality.
2. Show drawings for the selected direction with the brief visible, randomized
   positions, equal/neither/skip choices, and fixed identical and reversed
   controls. Preserve first answers and revisions. “Neither” rejects both;
   “equal” expresses no preference and does not itself mean either is acceptable.
3. Use development choices to revise a new art-only judge, then freeze it before
   independent representative validation. Never reuse these preferences, the
   32 visible development briefs or the old monitoring holdout as fresh validation.
4. Measure unwanted text/arrows, subject fidelity, composition and style
   separately. Test an uncluttered but wrong/empty drawing against a good one,
   and a good lightly shaded sketch against a flat but less effective one, so
   the reward cannot succeed merely by deleting content or minimizing ink.
5. Retain the existing agreement thresholds and all earlier failures. Passing
   human controls does not erase the old judge's 3/5 alignment failure. A new
   recipe needs its own generation/judge hashes, baseline and passing controls
   plus independent alignment before training; technical training remains blocked.

Training remains paused. This reference study does not authorize a resume.
