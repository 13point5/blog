# Experiment results

Run started December 28, 2026 (UTC), based on `design/paper-and-ink` at
`4a5dd3e1fcec5e4ec2baa428769f05523b943593`.

## Live smoke test

- Explicit free Inkling 2 Mini model ID; current token prices and checkpoint
  storage rate verified as zero before running.
- Four distinct icon candidates; all four passed schema, geometry and render checks.
- 36 visual comparisons: every pair, both orders, three criteria.
- Rewards: 0.9241, 0.7505, 0.8436, 0.8331. These are training rewards, not a
  before/after improvement measurement.
- One completed optimizer update; sampler weights and optimizer state saved.
- Individual candidate seeds and duplicate-image handling verified in the live
  pipeline; regression tests added.

## Pilot

Completed 12 total steps and 11 optimizer updates. There were 48 policy
rollouts, of which 38 rendered successfully (79.2%). One all-invalid group
skipped its update. Several complex covers exhausted the 8,192-token budget;
these are recorded as failures, not silently retried.

The final pre-update rollout batch measured sampled entropy 0.4475 nats/token
and k3 KL against the frozen base 0.007254 nats/token. These diagnostics started
at step 9; earlier training values are absent. They are estimates on different
training prompts, not evidence that quality improved.

Saved checkpoint: step 12, 11 optimizer updates. Remote checkpoint TTL is seven
days. The local adapter export succeeded (1.48 GB, 434 tensors, LoRA rank 32).
The complete equal-sample evaluation used 12 held-out prompts, six distinct
subjects, and 24 drawings per model. Every attempted drawing was included.

| Full held-out evaluation | Base | Step 12 |
| --- | ---: | ---: |
| Mean reward, including invalid drawings | 0.6225 | 0.7074 |
| Valid drawings | 18/24 | 22/24 |

The gain is concentrated in the harder briefs where base outputs often failed
to render. On the first eight briefs, both models produced 16/16 valid drawings;
their mean rewards were 0.8246 for base and 0.7975 for step 12.

Mean paired reward difference: **+0.0849**. An exploratory 95% bootstrap
interval, resampling six subject clusters rather than treating cover/icon
pairs as independent subjects, is [-0.0772, +0.3356]. This
small pilot does not establish a reliable quality improvement. The verifier is
frozen but from the same model family; its scores are not an independent art
benchmark. The larger 256/50 dataset has not been trained.

The dashboard's progress curve uses the same four briefs at every checkpoint,
including step 12; the final full evaluation does not change that cohort:

| Checkpoint | Base control | Trained | Difference |
| --- | ---: | ---: | ---: |
| 1 | 0.827 | 0.824 | -0.003 |
| 4 | 0.833 | 0.722 | -0.111 |
| 8 | 0.848 | 0.800 | -0.048 |
| 12 | 0.838 | 0.787 | -0.051 |

Base drawings are cached and unchanged. Their scores vary because each
checkpoint is judged again against new candidates. Inspect the paired gaps
and drawings, not just the raw score curve.

## Dataset and dashboard

- Frozen pilot split: 48 training / 12 held-out prompts.
- Expanded `v2` split prepared: 256 training / 50 held-out prompts, matching
  OpenVerify's prompt counts. It has not been trained in this pilot.
- Original briefs, 128 train subjects and 25 held-out subjects, two formats
  each. All pilot split assignments are preserved.
- Paper-and-ink dashboard: reward, held-out reward, KL, sampled entropy,
  validity, token count, checkpoint scrubber, and all paired evaluation samples.
- 27 offline tests pass. Desktop and 390-pixel mobile interaction checks pass;
  no horizontal overflow or browser JavaScript errors were observed.

Training uses the verified free model ID and free checkpoint storage. A billing
usage query initially returned no finalized data, so a settled invoice total
has not been independently confirmed.

## Workspace artifacts

The following files are available in the Cloud workspace and excluded from Git:

- `art-runs/adapter-step-12/adapter_model.safetensors`: downloaded LoRA weights.
- `art-runs/adapter-step-12/adapter_config.json`: PEFT configuration.
- `art-runs/adapter-step-12/training-manifest.json`: base model ID, checkpoint
  paths, training settings and timestamps.
- `art-runs/pilot-instrumented-20261228/checkpoint.json`: hosted sampling and
  resume paths, valid for seven days from checkpoint creation.
- `art-runs/dataset-v2/{train,heldout}.json`: the exact expanded drawing briefs.
- `art-runs/ink-lab.html`: portable dashboard with embedded metrics and drawings.
- `art-runs/evaluation-summary.json`: the final paired evaluation statistics.
- `art-runs/website-demo/selected.{json,svg,png}`: a judge-selected demonstration
  cover from four candidates. This is not an equal-sample quality comparison.

The adapter file was opened successfully with `safetensors`; all 434 tensor
entries and the rank-32 PEFT configuration were inspected. Local inference with
base weights has not been tested. The hosted step-12 sampler was exercised by
the held-out evaluation and the demonstration cover generator.

The live base-against-itself diagnostic calibration measured k3 KL = 0 over
2,048 generated tokens. No model reasoning text was saved or displayed.
