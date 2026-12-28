# Paper-and-ink art RL

The current `v4` experiment targets full-size illustrations and technical figures
for the blog: **256 training briefs / 50 held-out briefs across 16 domains**.
Half the training set is diagrams; half is scenes and objects. Charts contain
explicit synthetic data; statecharts, schemas, circuits and geometry include
facts the judge can verify. There is no icon-size training target or cover/icon
multiplication of the same brief.

The [public Ink lab](https://ink-lab-training.safe-goby-3186.chatgpt.site) shows only
the current job. The first v4 run targets **64 updates × four briefs × five
candidates = 1,280 policy drawings**, with rank 32 and learning rate 4e-5.
Checkpoints occur at step 1 and every four steps, with an eight-brief fixed,
diverse held-out progress cohort and all 50 prompts at the end. Both base and
trained models receive two samples per prompt; failed drawings remain failures.
The API judge is frozen Inkling 2 Mini through the existing Tinker account.
No DeepSeek credential is needed. Independent-context assistant panels review
calibration examples and selected checkpoints; they are not an unattended API.
See [the current recipe and calibration results](NORMAL_ART_RECIPE.md).

Outputs use a validated 960×640 vector schema with paths, fills, line styles and
real text, then export to SVG/PNG. This extends the blog's original path-only
format; use the exported SVG asset rather than passing the new data directly to
an older `PostArt` component. Text containment, padding, overlaps, connector
routing and clipping are explicit generation and judging requirements.

The narrow v3 run, its checkpoint, and earlier pilots remain archived. Their
metrics and judge approvals are not inherited by v4. See [historical results](RESULTS.md)
and the [earlier format probe](ORIGINAL_RECIPE_COMPARISON.md), which covered icon/cover
briefs and does **not** settle the best format for the broader current task.
Credentials and raw run artifacts stay outside Git and the public data feed.

## Relationship to OpenVerify

[OpenVerify's article](https://open-verify.com/open-ended-rl/) and
[Paint-RL](https://github.com/OpenVerify-AI/Paint-RL) motivate the recipe.
The v4 judge returns to their pairwise method: three separate criteria,
A–T probability-weighted grades, temperature 1, low reasoning effort, four
position-balanced passes per pair, and centered group advantages. The criteria
are adapted to factual fidelity, visual communication and ink craft. The
renderer, dataset, output limit, smaller initial run budget and assistant
review panel are adaptations. The earlier low-temperature pointwise judge and
additional ranking-uncertainty gate are not used in v4.

The current full-size API calibration passed 96 comparisons, including blank,
scribble, wrong-subject, wrong-data, reversed-arrow, text-overlap and identical
controls. Its preferences matched each of two blinded assistant reviewers on
7/8 preview pairs (6/7 when excluding the failed café pair). One assistant
reviewer failed an identical-image control, so those reviews are not treated as
infallible ground truth. Passing these small checks is not proof of human taste
alignment or future reward robustness. Controls repeat at checkpoints.

## Free-tier constraints

The only accepted model is:

```text
thinkingmachines/Inkling-2-Mini:peft:65536:free
```

[Official pricing](https://tinker-docs.thinkingmachines.ai/tinker/models/models_and_pricing/)
lists zero training, sampling and prefill prices, a 64K limit, throttling, and a
positive-balance requirement for prepaid accounts. Free checkpoint storage is
available up to 100 checkpoints or 100 GB; some existing organizations remain
on paid storage. The recipe verifies current machine-readable pricing, account
access, model availability and a zero storage rate before doing model work.
Missing information fails closed. It never upgrades the model or storage plan,
adds credit, invokes an external paid judge, or falls back to another provider.
The reported holiday rate-limit increase and its exact end date were not
independently verified; the recipe does not rely on it.

## Setup and run

Use Python 3.12 with `requirements.txt`. The current Cloud environment uses
`/workspace/.venv-art/bin/python`. Keep the Tinker credential in a private file
outside Git and pass its path with `--key-file`; do not paste it into commands.

```bash
python -m pytest recipes/ink_rl -q
python -m recipes.ink_rl.run plan --dataset v4 --steps 64 \
  --prompts-per-step 4 --group-size 5 --max-tokens 32768 \
  --judge-protocol openverify-broad-v4 --verifier-repeats 2
python -m recipes.ink_rl.run dataset --dataset v4 --out art-runs/dataset-v4
python -m recipes.ink_rl.broad_judge_audit \
  --fixtures recipes/ink_rl/fixtures/broad-v4 \
  --out art-runs/judge-broad-startup.json \
  --key-file /workspace/.secrets/tinker_api_key
```

For a new run, adapt the paths in `full-job.example.json` and
`full-dashboard.example.json`, then save them under `art-runs/`. Do not overwrite
an active job's state. The supervisor launches the frozen baseline, training,
evaluations and public publisher, and holds an exclusive lock against duplicates:

```bash
python -m recipes.ink_rl.supervise --config art-runs/full-job.json
```

The current job is already running. Its explicit stop file is
`art-runs/full-stop.json`; setting it stops progression while preserving saved
checkpoints. Transient failures can resume; a failed judge control must be
investigated and recalibrated rather than silently overridden.

A standalone preview and blind-review packet can be generated without updates:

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
