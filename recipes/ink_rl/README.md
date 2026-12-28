# Paper-and-ink art RL

The active `v5-art` job trains **simple outline sketches** matching the blog
branch: **384 training briefs and 24 held-out artwork briefs**, across eight
themes. Each theme has 48 training briefs. The full prepared dataset is 512/50
with 75% artwork, but its 128 technical briefs remain blocked after the judge
failed real schema checks. The public dashboard distinguishes the active stage
from that prepared set, defaults to artwork and provides SVG downloads.

[Public Ink lab](https://ink-lab-training.safe-goby-3186.chatgpt.site) ·
[Recipe and calibration](NORMAL_ART_RECIPE.md)

The job targets 96 updates × four briefs × five candidates: 1,920 policy
attempts, one shuffled pass through the 384 artwork prompts. Rank 32, LR 4e-5, checkpoint
at step 1/every four, eight fixed held-out progress briefs and all 24 at the end.
Base and trained comparisons use two samples each. Failed attempts stay in the
metrics. The Tinker API judge uses the same existing key; no DeepSeek key is
needed. Blind assistant panels calibrate and spot-check it, rather than being
assumed reliable by default.

The renderer validates 960×640 paths, fills and real text, then exports SVG/PNG.
Simple style means thin contours, blank interiors, sparse identifying lines and
open cream paper. It does not mean small, thick icons. Technical text containment,
padding, intersections, connector endpoints and clipping are explicit checks.
Use exported SVGs rather than passing the extended schema to old `PostArt` code.

The old v4 run was stopped after one update for stronger calibration. A 30-drawing
hint experiment exposed a real schema judgment error despite passing the pooled
agreement threshold. Full-resolution input, explicit endpoint checks, a higher-effort Mini probe
and a bounded larger-Inkling probe still did not fix the actual schema ranking.
The artwork stage uses separate passing art controls and a blind style review.
Its approval cannot start mixed technical training. Launch and resume require
matching calibration hashes.

[OpenVerify](https://open-verify.com/open-ended-rl/) and
[Paint-RL](https://github.com/OpenVerify-AI/Paint-RL) motivate the pairwise,
three-criterion, A–T probability-weighted recipe. Dataset, style prompts,
renderer, free judge model and 960-pixel inspection input are adaptations.
The old 448-pixel setup missed a real field attachment. See the recipe for
measured checks, limitations and the distinction between artistic preferences
and known semantic defects. Earlier runs remain archived, with separate curves.

## Free-tier constraints

The training and continuous artwork judge use only:

```text
thinkingmachines/Inkling-2-Mini:peft:65536:free
```

[Official pricing](https://tinker-docs.thinkingmachines.ai/tinker/models/models_and_pricing/)
lists zero training, sampling and prefill prices, a 64K limit, throttling, and a
positive-balance requirement for prepaid accounts. Free checkpoint storage is
available up to 100 checkpoints or 100 GB; some existing organizations remain
on paid storage. The recipe verifies current machine-readable pricing, account
access, model availability and a zero storage rate before doing model work.
Missing information fails closed. Training never upgrades the model or storage
plan, adds credit or falls back to a paid provider. One separate 12-call
Inkling-2-Small calibration probe used the existing account credit with a
conservative $0.50 ceiling; it failed to fix the schema ranking and is not used
for training. No further paid model calls are scheduled.
The reported holiday rate-limit increase and its exact end date were not
independently verified; the recipe does not rely on it.

## Setup and run

Use Python 3.12 with `requirements.txt`. The current Cloud environment uses
`/workspace/.venv-art/bin/python`. Keep the Tinker credential in a private file
outside Git and pass its path with `--key-file`; do not paste it into commands.

```bash
python -m pytest recipes/ink_rl -q
python -m recipes.ink_rl.run plan --dataset v5-art --steps 96 \
  --prompts-per-step 4 --group-size 5 --max-tokens 32768 \
  --judge-protocol openverify-sketch-v5 --verifier-repeats 2
python -m recipes.ink_rl.run dataset --dataset v5-art --out art-runs/dataset-v5-art
python -m recipes.ink_rl.art_stage_audit \
  --fixtures recipes/ink_rl/fixtures/art-stage-v5 \
  --out art-runs/judge-art-stage-startup.json
```

For a new run, adapt the paths in `full-job.example.json` and
`full-dashboard.example.json`, then save them under `art-runs/`. Do not overwrite
an active job's state. The supervisor launches the frozen baseline, training,
evaluations and public publisher, and holds an exclusive lock against duplicates:

```bash
python -m recipes.ink_rl.supervise --config art-runs/full-job.json
```

The explicit stop file is
`art-runs/full-stop.json`; setting it stops progression while preserving saved
checkpoints. Transient failures can resume; a failed judge control must be
investigated and recalibrated rather than silently overridden.

A standalone format preview and blind-review packet can be generated without updates (the current style calibration uses `sketch_probe` and `sketch_panel`):

```bash
python -m recipes.ink_rl.normal_probe --out art-runs/fresh-preview \
  --key-file /workspace/.secrets/tinker_api_key
python -m recipes.ink_rl.panel_review prepare \
  --source art-runs/fresh-preview --out art-runs/fresh-panel
# Separate reviewers inspect their own packet and PNGs and save review.json.
python -m recipes.ink_rl.panel_review aggregate --out art-runs/fresh-panel
```

The public dashboard reports real reward, held-out comparisons, sampled-token
entropy, estimated KL to the frozen base, validity, token length and judge
checks. Its sketchbook supports checkpoint scrubbing and equal-sample before/after
comparisons. Before any updates, it clearly labels two base previews instead.
Only curated metrics, validated drawing assets and short reviewer evidence are
published; the browser never receives the Tinker key. Failed/archived experiments
remain on disk and are not mixed into the current curve.

The public Site is durable; the training supervisor requires its Cloud host.
The hourly watch can inspect and recover work only when its inherited environment
is accessible. See [current details](NORMAL_ART_RECIPE.md), [historical results](RESULTS.md)
and [legacy instructions](LEGACY_RECIPE.md).
