# Paper-and-ink art RL

An experimental Tinker recipe for `design/paper-and-ink`, inspected at
`4a5dd3e1fcec5e4ec2baa428769f05523b943593` (December 27, 2026).
It learns to emit the same `{viewBox, strokes, description}` data used by
[`PostArt`](../../app/components/post-art.tsx) and
[`lib/art/posts.mjs`](../../lib/art/posts.mjs).

**Current result:** the free-tier pilot completed 12 steps and 11 optimizer
updates, with 38/48 valid drawings. Its rank-32 LoRA adapter was downloaded and
validated. The live dashboard shows actual rollouts and metrics. The complete
held-out evaluation improved validity from 18/24 to 22/24 drawings; broader
drawing-quality improvement remains uncertain. The expanded dataset is ready but
has not been trained. The local suite has 27 passing tests. See
[experiment results](RESULTS.md) for measured results and artifact locations.
The key is not part of this repository.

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
visual criteria, pairwise comparisons in both orders, and group-centered RL
advantages. It replaces arbitrary sketch execution with validated path data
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
This runner uses one prompt group per optimizer step. An 800-step v2 run with
four candidates would generate 3,200 drawings, at most 28,800 judge requests.
It shuffles the complete prompt pool each epoch without discarding subjects.

```bash
# Offline: export and inspect the exact briefs and proposed call count.
.venv-ink/bin/python -m recipes.ink_rl.run dataset --dataset v2 --out art-runs/data-v2
.venv-ink/bin/python -m recipes.ink_rl.run plan --dataset v2 --steps 800

# Fresh larger experiment; do not mix its split with a resumed pilot.
.venv-ink/bin/python -m recipes.ink_rl.run train --dataset v2 --steps 800 \
  --out art-runs/v2
```

Failed/truncated/blank/out-of-bounds outputs
receive zero. Valid images earn `0.1 + 0.9 * visual_score`. If only one candidate
is valid, it receives just the 0.1 format gate; no visual score is fabricated.
Constant-reward groups skip the optimizer. `status.json` records the actual
number of optimizer updates, including a `no_learning_signal` outcome.

Persistent checkpoints are saved every four pilot steps (32 for v2) and at the end, with a
**seven-day TTL**. `checkpoint.json` records both resumable training state and
sampler weights. The trainer also saves metrics, comparison scores and a
`gallery.html`; it does not save model reasoning traces. A failed scoring call
stops training rather than silently becoming a tie. Resume from the most recent
saved manifest into a new directory; `--steps` is the total target step count.
Free storage headroom is rechecked before every persistent checkpoint. The
runner stops before approaching the free quota; it does not delete unrelated
checkpoints or silently enable paid storage.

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
prompt at the same token limit, effort and seeds. It scores the combined group
without telling the verifier which model produced each candidate. Inspect
validity and *all* rewards, not only the best examples. The judge is frozen but
from the same model family, so this is a useful diagnostic, not an independent
benchmark or a substitute for your visual preferences. A 12-step pilot may
regress; select a checkpoint only after looking at the held-out gallery.
The cached base drawings stay fixed, but their scores can vary: each checkpoint
is judged again against a new group of candidates. Compare the trained/base gap
within each checkpoint; the raw score curve is not an absolute quality scale.
Use `--eval-limit 4` for a fixed progress probe, and omit it for the full split.
Use `--dataset v2` consistently for a v2 baseline and evaluation. Cache settings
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

The `plan` call count covers training only; progress and final evaluations add
up to 36 judge requests per brief, plus two trained samples. The cached baseline
costs two samples per held-out brief once. Training pauses for each evaluation,
and a failed evaluation leaves the preceding training checkpoint resumable.

## Live dashboard

```bash
.venv-ink/bin/python -m recipes.ink_rl.dashboard --root art-runs --port 3000
```

Open the server at port 3000. It reads local artifacts every seven seconds and
never receives an API key. `art-runs/dashboard.json` chooses the experiment:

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
The held-out curve always uses the same first four briefs even when the final
evaluation includes the full split. Full-evaluation drawings remain browseable.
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
