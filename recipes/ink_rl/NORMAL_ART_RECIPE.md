# Simple blog sketches and readable technical figures

The target is the branch's simple outline artwork: open books, computer-and-owl
sketches and the Hogwarts silhouette. Even large scenes use thin contours,
mostly blank interiors, a few identifying marks and generous cream paper.
The first generated engraved references were too detailed; the user corrected
that direction before this job launched. Normal-size means a readable canvas,
not elaborate rendering.

| Setting | Current recipe |
|---|---|
| Policy and continuous judge | Free Inkling 2 Mini through the existing Tinker account |
| Active training data | 384 artwork briefs; technical stage blocked |
| Full prepared dataset | 512 briefs: 384 artwork / 128 technical (75% artwork) |
| Artwork themes | Hogwarts, books, cafés, animals, flowers, desks, landscapes, scientific objects; 48 each |
| Technical themes | Curves, statecharts, flowcharts, systems, databases, chips, math, geometry; 16 each |
| Active held-out data | 24 artwork scenarios, unchanged from the v4 benchmark |
| Prepared technical holdout | 26 scenarios; not included in artwork reward curves |
| Format | 960×640 validated vector paths and real text, exported to SVG/PNG |
| Generator | Temperature 1, effort 0.7, max 32,768 tokens |
| Optimization | LoRA rank 32, LR 4e-5, group-centered importance sampling |
| Budget | 96 updates × 4 briefs × 5 candidates = 1,920 policy attempts, one shuffled pass |
| Judge | Three criteria, expected A–T grades, each image order twice |
| Evaluation | Eight fixed diverse prompts at step 1/every 4; all 24 artwork briefs at the end |
| Comparison | Two frozen base samples and two trained samples per held-out brief |

Every chart uses explicitly synthetic data. Graphs, schemas and geometry include
checkable facts. The new 256 artwork scenarios are authored prompts; Pinterest
and existing blog art inform themes/style, not copied training images. The
benchmark holds out scenarios within shared domains; it is not domain OOD.

The full prepared dataset retains the original 256 training rows and all 50
held-out rows. The active stage is an exact artwork-only subset, with 384/24 rows. The
generation system prompt is now sparse outline sketching, so the job uses a
**new frozen baseline** and a new curve. Older v4 measurements do not establish
improvement for this corrected style. Generation and judge hashes prevent
silently reusing old caches, checkpoints or approvals.

## Calibration before launch

The first assistance experiment generated 30 valid drawings: five briefs, three
hint levels and two samples per level. Two independent assistant contexts
reviewed 30 comparisons plus controls, blind to source and hint level. Both
passed three controls and a reversed comparison. The old judge agreed on
13/16 non-tied consensus pairs (81.25%), including 5/6 validation pairs.

That aggregate result was insufficient: both reviewers identified a real schema
where the old judge preferred a wrong field attachment and a line crossing a
foreign-key label. The job stayed paused. The revised judge inspects images at
960 pixels rather than 448, explicitly traces actual connector endpoints, and
penalizes detailed engraving when the requested style is a simple sketch.
The original error is a development regression; fresh Library and Project
schema fixtures test transfer to different labels and arrangements.

A separate frozen style experiment generates 18 drawings across six briefs and
three guidance levels. Its 24 comparisons include original blog sketches and
detailed reference candidates; references are never presumed gold. Two fresh
blind contexts score fidelity, clarity, craft and composition, with explicit
layout flags. Three briefs are reserved for validation. More hints, more detail,
or assistant provenance are not quality labels. Failed attempts remain visible.

The launch gate requires two reliable reviewers, at least ten non-tied consensus
pairs, at least 80% API agreement overall and on at least three validation pairs,
and at most 1% rejected grade responses. The full technical audit also requires
blank/noise/wrong-subject discrimination, numerical accuracy, arrow and field
attachments, containment/overlap checks, identical-image consistency, low order
bias and repeatability. Checkpoint controls continue during training.

The free low-effort judge passed the artwork gate: 9/11 clear consensus pairs
(81.8%), including 6/7 held-aside pairs. Raw preference agreement was 14/18
(77.8%). The predeclared 0.25-point reviewer margin excludes near ties; invalid
drawings cannot inflate visual agreement. Both reviewers passed 3/3 controls
and the reversed repeat. Seventeen of eighteen simple-style generations rendered.

Art-only controls passed 120 calls: maximum ordering effect 0.0214, identical
image gap below 0.000001, repeat standard deviation 0.0069 and zero rejected
grades. The broader technical audit failed its ordering gate (maximum 0.2108),
and the original schema remained misranked. Higher Mini reasoning effort and a
12-call Inkling-2-Small probe also failed to fix that ranking. The larger probe
had a conservative $0.50 ceiling from existing credit; it is not the training
judge and no paid training fallback is enabled.

The active job therefore contains only the calibrated artwork scope. Technical
prompts remain prepared but are excluded from both training and current reward
curves. A scoped art approval cannot authorize a mixed run. Per-prompt sampling
seeds preserve 22 already-generated baseline attempts, including failures,
when forming the exact 24-prompt artwork subset.

See `SKETCH_CALIBRATION.json` for the measured report and protocol hashes.
These are small calibration screens, not a human taste benchmark. Same-family
policy/judge biases and correlated assistant-reviewer mistakes remain possible.

## Differences from OpenVerify

The recipe retains pairwise comparison, three separate criteria, A–T logprob
expectations, temperature 1, low judge effort, position-balanced repetitions and
group-centered advantages. It adapts the prompts, vector renderer, dataset and
run budget. The continuous judge is the available free Inkling model, not an
assumed DeepSeek credential. Full-size technical text required a 960-pixel judge
input after the 448-pixel setup missed an actual schema defect. The additional
old pointwise uncertainty gate is not used. This is an adaptation, not a claim
to reproduce their study unchanged or prove absence of overfitting.

## Operation and visibility

The public dashboard shows only the current job, theme counts, artwork first,
SVG downloads, checkpoint scrubbing, real rewards, held-out comparisons, KL and
sampled entropy. Training drawings precede their numbered optimizer update.
Noisy reward changes alone are not proof of better art; compare held-out images.
Failures and archived runs remain on disk rather than mixed into the new curve.

The supervisor requires current API and blind-panel evidence before launch or
resume, rechecks free pricing, saves checkpoints, retries bounded transient
failures and halts on judge/contract/billing errors. The hourly watch can use
fresh blind subagents to review checkpoints. It requires access to the Cloud
host; the public Site and its last published state are durable. A stale heartbeat
is displayed as waiting. No credentials or raw provider reasoning are published.
