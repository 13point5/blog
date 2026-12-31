> Historical v1–v3 notes, retained for provenance. Current configurations are v4; use the repository at commit `bda5be73eebabcf1418ef9637e51557a8931d28a` to reproduce these older commands. See [the current recipe](README.md).

# Paper-and-ink art RL

An experimental Tinker recipe for `design/paper-and-ink`, inspected at
`4a5dd3e1fcec5e4ec2baa428769f05523b943593` (December 27, 2026).
It learns to emit the same `{viewBox, strokes, description}` data used by
[`PostArt`](../../app/components/post-art.tsx) and
[`lib/art/posts.mjs`](../../lib/art/posts.mjs).

The [public Ink lab](https://ink-lab-training.safe-goby-3186.chatgpt.site) separates
the full experiment, calibration batch and completed pilot. The full budget is
800 updates × eight briefs × five candidates: **32,000 policy drawings**, one
training seed. Dataset `v3` contains 256 training / 50 held-out original briefs,
enriched with features inferred from 12 visually inspected Pinterest references.
See [reference prompts](PINTEREST_PROMPTS.md) and [judge calibration](JUDGE_EVALUATION.md). The full job is gated on passing
challenge controls, fresh validation of the eight-grade averaged reward, and repeated-ranking tests; its live status is
shown publicly, including pauses.

The completed 12-step pilot has a downloaded rank-32 adapter. Its full held-out
evaluation improved validity from 18/24 to 22/24 drawings; broader quality
improvement remains uncertain. A separate 40-drawing calibration batch completed
one update and saved a checkpoint before the reward prompt and dataset changed.
It is not mixed into the final experiment. See [results](RESULTS.md).
Credentials remain outside the repository and public dashboard.

## Can we use OpenVerify as-is?

For watercolor paintings, largely yes: [Paint-RL](https://github.com/OpenVerify-AI/Paint-RL)
contains a working-looking training recipe and a public step-800 Inkling 2 Mini
checkpoint. Its published model path is
`tinker://d12242cd-04fe-5d1c-846e-081a5c288abe:train:0/sampler_weights/000800`.
Access, output quality, and rebinding that checkpoint to the free model ID have
**not** been tested here. Do not run its sample command expecting it to be free:
the README uses the paid 256K model, and default training uses paid Inkling-Small.

For this website, adapt it. The branch uses charcoal ink `#211f1c`, warm paper
`#f9f5eb`, wide 660×246 covers and 56×56 icons. OpenVerify generates p5.brush
JavaScript for colorful 512×512 watercolor images; its prompt, rendering rules,
dataset and watercolor reward conflict with the site's existing SVG art.

This implementation reuses the **method and `llm-verifier` package**, not a
vendored copy of Paint-RL. It keeps A–T probability-weighted grades, separate
visual criteria and group-centered RL advantages. The original paired protocol
is available for calibration. It failed an order-bias control on rough ink art,
so the full recipe uses independently graded single images with eight
repeats per criterion. Temperature 1 also failed repeat-consistency controls;
the full recipe freezes temperature 0.3. Its eight-grade averaged reward passed
three control audits covering nine anchors; individual calls remain noisy. This is an adaptation, not the paper's exact tournament. It replaces arbitrary sketch execution with validated path data
and CPU rasterization, and changes the criteria to subject fidelity, ink craft,
and web composition. The base model verifies the trainable policy's images;
the verifier is frozen throughout training.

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

From the repository root, with Python 3.12 and `uv`:

```bash
uv venv .venv-ink
uv pip install --python .venv-ink/bin/python -r recipes/ink_rl/requirements.txt
.venv-ink/bin/python -m pytest recipes/ink_rl -q
.venv-ink/bin/python -m recipes.ink_rl.run plan
```

No local GPU or browser is required. CairoSVG needs the platform's Cairo shared
library (already available in the tested Cloud environment). Tinker hosts the
model computation; the Cookbook brings PyTorch as a dependency.

Supply `TINKER_API_KEY` through your secret manager, or set
`TINKER_API_KEY_FILE` to a mode-600 file **outside the repository**. `--key-file`
also accepts a file path, never a literal key. Do not commit credentials or put
them in command-line arguments.

```bash
.venv-ink/bin/python -m recipes.ink_rl.run preflight

# Verify the full API path with a one-step run first.
.venv-ink/bin/python -m recipes.ink_rl.run train --steps 1 --out art-runs/smoke

# A fresh 12-step pilot, or resume the successful smoke run below.
.venv-ink/bin/python -m recipes.ink_rl.run train --out art-runs/pilot

# Alternative: carry forward smoke's weights AND optimizer state.
.venv-ink/bin/python -m recipes.ink_rl.run train --steps 12 \
  --resume art-runs/smoke/checkpoint.json --out art-runs/pilot-resumed
```

The default pilot uses LoRA rank 32, learning rate 4e-5, effort 0.7, one prompt
per step and four rollouts. It makes 48 policy samples and at most 432 verifier
requests (six pairs × three criteria × two orders × 12 steps). This is a small
pipeline/learning experiment, **not** a reproduction of the 800-step paper or
a promise of useful improvement. A full-rate wall-clock estimate needs a live
smoke run; free-tier queuing can dominate runtime.

Candidates use separate single-sample API calls with distinct reproducible
seeds. The live smoke test found that an explicit seed shared by a multi-sample
request can return identical candidates. Exact duplicate rendered images now
receive the same reward and are scored only once, so verifier noise cannot
create artificial preference differences between identical drawings.

The frozen pilot has 48 training prompts and 12 held-out prompts. The expanded
`v2` split has **256 training prompts and 50 held-out prompts**: 128 and 25
original subjects, respectively, each in cover and icon format. No pilot
training subject moves into the expanded held-out split. These are drawing
briefs, not target images; the policy generates fresh candidates during RL.

OpenVerify also used 256 training and 50 held-out prompts, but its 800-step run
generated **32,000 training drawings** (eight prompts × five candidates per
step). Matching dataset size alone does not reproduce that training budget.
This runner supports up to eight independent prompt groups per optimizer step.
The full recipe matches that 32,000-drawing budget, with up to 768,000 training
verifier calls, plus audits and evaluation. Each group's advantages are centered
separately. The prompt pool is shuffled each epoch without discarding subjects.
Dataset `v3` retains the exact subject split and adds Pinterest-derived brief
modifiers; training and held-out reference IDs and URLs are also disjoint.

```bash
# Offline: export and inspect the exact briefs and proposed call count.
.venv-ink/bin/python -m recipes.ink_rl.run dataset --dataset v2 --out art-runs/data-v2
.venv-ink/bin/python -m recipes.ink_rl.run plan --dataset v2 --steps 800

# Prepare the full dataset and frozen baseline.
.venv-ink/bin/python -m recipes.ink_rl.run dataset --dataset v3 --out art-runs/dataset-v3
.venv-ink/bin/python -m recipes.ink_rl.run baseline --dataset v3 --max-tokens 16384 \
  --out art-runs/pinterest-baseline

# Audit the actual eight-grade reward on all three fixed sets.
for fixture_pair in validation:challenge final-validation:challenge2 lowtemp-validation:validation; do
  .venv-ink/bin/python -m recipes.ink_rl.judge_audit \
    --fixtures "recipes/ink_rl/fixtures/${fixture_pair%:*}" \
    --out "art-runs/judge-production-${fixture_pair#*:}.json" \
    --judge-protocol ink-pointwise-lowtemp-v1 --aggregation-repeats 8 \
    --key-file "$TINKER_API_KEY_FILE" || break
done
.venv-ink/bin/python -m recipes.ink_rl.judge_audit --precision \
  --fixtures recipes/ink_rl/fixtures/lowtemp-validation \
  --out art-runs/judge-lowtemp-precision.json --judge-protocol ink-pointwise-lowtemp-v1 \
  --key-file "$TINKER_API_KEY_FILE"

# Copy these templates only when creating a NEW experiment; edit paths as needed.
cp recipes/ink_rl/full-job.example.json art-runs/full-job.json
cp recipes/ink_rl/full-dashboard.example.json art-runs/full-dashboard.json
.venv-ink/bin/python -m recipes.ink_rl.supervise --config art-runs/full-job.json

# The supervisor verifies all challenge/fresh reports and the ranking diagnostic.
# It writes judge-startup-pointwise.json and launches the following equivalent
# command itself. Do not also start a second trainer manually:
.venv-ink/bin/python -m recipes.ink_rl.run train --dataset v3 --steps 800 \
  --prompts-per-step 8 --group-size 5 --group-concurrency 8 --concurrency 48 \
  --max-tokens 16384 --verifier-repeats 8 --uncertainty-gate \
  --judge-protocol ink-pointwise-lowtemp-v1 \
  --judge-fixtures recipes/ink_rl/fixtures/lowtemp-validation \
  --initial-audit art-runs/judge-startup-pointwise.json \
  --checkpoint-every 8 --keep-checkpoints 4 --evaluate-checkpoints --eval-limit 10 \
  --baseline-dir art-runs/pinterest-baseline --out art-runs/pinterest-run-001
```

Failed/truncated/blank/out-of-bounds outputs
receive zero. Valid images earn `0.1 + 0.9 * visual_score`. For the paired protocol, a lone valid candidate receives only the 0.1 format gate.
The pointwise protocol can actually grade a lone valid image; it never invents a score.
Unresolved differences are reduced by twice their repeat standard error and a
0.005 floor. Groups with no remaining learning signal skip the optimizer. `status.json` records the actual
number of optimizer updates, including a `no_learning_signal` outcome.

Persistent checkpoints default to every four pilot steps (32 for expanded datasets).
The full command overrides this to eight; step one and the final step are also saved.
TTL is **seven days for the pilot and fourteen days for expanded runs**.
`checkpoint.json` records both resumable training state and
sampler weights. The trainer also saves metrics, comparison scores and a
`gallery.html`; it does not save model reasoning traces. A failed scoring call
stops training rather than silently becoming a tie. Resume from the most recent
saved manifest into a new directory; `--steps` is the total target step count.
Free storage headroom is rechecked before every persistent checkpoint. The
runner stops before approaching the free quota. With `--keep-checkpoints 4`, it
retains the last four owned full-run checkpoints and the best probe checkpoint,
deleting only older paths in this run's saved ledger. Images and metrics stay local.
Judge prompt hashes, dataset, generation settings and verification repeats must
match on resume. Baseline recovery preserves failed draws and samples only missing
candidates (`--resume-baseline`). Partial evaluations use `--resume-evaluation`.

## Evaluate and generate

```bash
# Freeze the same base drawings for every checkpoint comparison.
.venv-ink/bin/python -m recipes.ink_rl.run baseline --out art-runs/base-cache

.venv-ink/bin/python -m recipes.ink_rl.run evaluate \
  --checkpoint art-runs/pilot/checkpoint.json --baseline-dir art-runs/base-cache \
  --out art-runs/evaluation

.venv-ink/bin/python -m recipes.ink_rl.run generate \
  --checkpoint art-runs/pilot/checkpoint.json \
  --subject 'an owl watching a computer learn to draw a branching tree' \
  --kind cover --out art-runs/new-cover
```

Evaluation gives base and trained models **two samples each** for every held-out
prompt at the same token limit, effort and seeds. The pilot scores a combined
group; the full pointwise recipe grades images independently. Neither tells the
verifier which model produced a candidate. Inspect
validity and *all* rewards, not only the best examples. The judge is frozen but
from the same model family, so this is a useful diagnostic, not an independent
benchmark or a substitute for your visual preferences. A 12-step pilot may
regress; select a checkpoint only after looking at the held-out gallery.
The paired pilot regraded cached base images against new opponents, so its base
scores vary. The pointwise full recipe caches base grades under the fixed judge
configuration as well as base drawings; new checkpoint candidates cannot change
them. Both base and trained full-run samples use eight independently sampled
grades per criterion.
Use `--eval-limit 4` for a fixed progress probe, and omit it for the full split.
Use the same dataset version consistently for baseline and evaluation. Cache settings
and the complete held-out prompt list must match exactly. Failed base samples
stay in the cache and comparison; they are never silently redrawn.

For unattended progress evaluations, generate the baseline once, then train with
`--evaluate-checkpoints --baseline-dir PATH`. Every persistent checkpoint runs
the fixed four-brief probe before training continues; the final checkpoint runs
the full held-out split. `--eval-limit` can set the probe size. Use a fresh
experiment root to keep separate runs and datasets out of the same chart:

```bash
.venv-ink/bin/python -m recipes.ink_rl.run baseline --dataset v2 \
  --out art-runs/v2-experiment/base-cache
.venv-ink/bin/python -m recipes.ink_rl.run train --dataset v2 --steps 800 \
  --out art-runs/v2-experiment/train --evaluate-checkpoints \
  --baseline-dir art-runs/v2-experiment/base-cache
```

The `plan` call count covers training only. Pointwise progress/final evaluation
uses 48 judge requests per brief for two trained drawings; base grading costs
another 48 requests once per brief and is cached. The paired pilot uses up to
36 judge requests per brief. The cached baseline
costs two samples per held-out brief once. Training pauses for each evaluation,
and a failed evaluation leaves the preceding training checkpoint resumable.

## Live dashboard

See [the OpenVerify comparison](ORIGINAL_RECIPE_COMPARISON.md) for the exact
method differences and the completed 45-drawing format/prompt feasibility test.

```bash
.venv-ink/bin/python -m recipes.ink_rl.dashboard --root art-runs --port 3000
```

Open the server at port 3000. It reads local artifacts every seven seconds and
never receives an API key. `art-runs/full-dashboard.json` selects the current job.
If it is absent, `art-runs/dashboard.json` supports standalone pilot runs:

```json
{
  "runs": ["smoke", "pilot-resumed"],
  "baseline": "base-cache",
  "dataset": {"train": 48, "heldout": 12},
  "next_dataset": {"train": 256, "heldout": 50},
  "probe_size": 4
}
```

The paper-and-ink view includes reward, held-out reward, sampled KL against the
frozen base, sampled entropy, validity and token count. Scrub training batches
or checkpoint comparisons; each comparison shows **all two samples per model**.
The held-out curve uses a fixed probe (four pilot briefs, ten full-run briefs)
even when the final evaluation includes the full split. The first ten full-run
briefs support checkpoint selection; the other 40 remain unused for selection. Full-evaluation drawings remain browseable.
Only evaluations for this experiment should be stored beneath the chosen root.

Entropy is mean negative log probability of sampled policy tokens at temperature
one, not exact full-vocabulary entropy. KL uses the nonnegative k3 estimator
`exp(logp_base - logp_policy) - 1 - (logp_base - logp_policy)`, averaged over
sampled tokens. Reference probabilities come from the frozen base on the same
prompt and completion. Diagnostics do not enter the reward or loss. Missing
measurements remain gaps. Training drawings and diagnostics are sampled before
their numbered update; checkpoint evaluations are sampled after it.

The server only exposes its page, curated metrics and PNG/SVG assets beneath
the run directory. Credentials, training checkpoints and arbitrary files are
not served. A personal Cloud preview stays authenticated and can restart the
dashboard after the workspace wakes; that restart does not resume training.

The public Site is hosted independently of this computer. A one-way publisher
uploads metrics and content-addressed drawing assets every 45 seconds. Anonymous
reads are allowed; writes require a separate private token. It has no training
controls or Tinker credential. Only the current job is published. Historical
pilot and calibration artifacts remain on disk and are not selectable publicly.
A missing heartbeat on an active job is shown as a stale update; a paused job
keeps its explicit pause status.

`python -m recipes.ink_rl.supervise --config art-runs/full-job.json` maintains the
authorized training job while this host runs. It adopts existing processes,
resumes durable checkpoints after transient failures, repeats precision audits,
checks free pricing hourly, and exports final/best adapters at completion. Judge,
configuration and billing failures require review. Recovery is bounded; it cannot
keep Cloud awake or restart itself after the host stops. Use the same command on
wake to recover. `--stop` records a persistent stop request. The live config contains
secret-file paths, never secret values, and stays outside Git. The committed
`full-job.example.json` and `full-dashboard.example.json` use this Cloud
workspace's paths and public URL; adjust them when reproducing elsewhere.
Copy them only for a new run so existing progress is not overwritten.

Save a portable copy for later. It embeds the measured data and drawings in one
HTML file, works without a server, and makes no API requests:

```bash
.venv-ink/bin/python -m recipes.ink_rl.dashboard --root art-runs \
  --snapshot art-runs/ink-lab.html
```

## Website artifacts and weights

`generate` exports every candidate and a verifier-selected `selected.json`,
`selected.svg`, and `selected.png`. JSON is the native site format. The SVG is
transparent with fixed dark strokes; the PNG includes the paper background.
Keep the selected JSON as build-time data and render it using the site's normal
`currentColor` SVG component. No API key, inference call or generated JavaScript
needs to run in the visitor's browser. This recipe does not change live artwork
or deploy the website.

Before the pilot checkpoint expires, download the chosen adapter:

```bash
.venv-ink/bin/python -m recipes.ink_rl.run export \
  --checkpoint art-runs/pilot/checkpoint.json --out art-runs/adapter
```

This uses [Tinker's checkpoint tools](https://tinker-docs.thinkingmachines.ai/tinker/checkpoints-and-weights/)
to download the adapter and its configuration, along with the training manifest.
It requires the [original Inkling 2 Mini base model](https://huggingface.co/thinkingmachines/Inkling-2-Mini)
for local inference; a LoRA
adapter alone is not a standalone full model. Export/serving validation status
is recorded in the experiment results.

## Research notes and sources

- [OpenVerify article](https://open-verify.com/open-ended-rl/), December 23, 2026:
  fine-grained verification improved reported sample efficiency by 1.23–1.69×
  versus discrete judging. These are their results, not evidence for our SVG task.
- [Paint-RL code](https://github.com/OpenVerify-AI/Paint-RL/tree/218f586e784bc771a0f6c7fcf0b33d8ded868d37)
  was inspected at that commit. Defaults use eight groups of five candidates,
  three criteria and four repeats: **960 verifier calls per step**, besides
  policy generation. The held-out evaluator defaults to another paid provider.
- The article's showcase selects the trained model's best of ten samples while
  showing single baseline samples. It combines post-training and test-time
  selection benefits. Our equal-sample held-out comparison avoids that mismatch.
- [LLM-as-a-Verifier](https://github.com/llm-as-a-verifier/llm-as-a-verifier)
  supplies the A–T scoring code. We require grade-token log probabilities;
  its fallback to a written grade is explicitly rejected here. The expected
  grade uses the visible top-logprob grade mass, not a full distribution over
  all possible model outputs.
- [Tinker changelog](https://tinker-docs.thinkingmachines.ai/changelog/)
  announces the free Inkling 2 Mini tier on November 23 and free checkpoint
  storage on November 4. [RL documentation](https://tinker-docs.thinkingmachines.ai/cookbook/rl/)
  explains the managed training workflow; the installed SDK 0.42.0 and
  Cookbook 0.7.2 interfaces were also inspected locally.

The Paint-RL repository did not include a top-level license file at the inspected
commit, although the OpenVerify site footer says Apache 2.0. Rather than assuming
a license for copied source, this recipe depends on the separately published
`llm-verifier` package and attributes the research above.
