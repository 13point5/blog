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
days. Local adapter export and full 12-prompt, equal-sample evaluation are in
progress. Fixed four-prompt probes at steps 1, 4, 8 and 12 populate the dashboard;
the final full evaluation does not change the four-prompt progress cohort.
No quality improvement is claimed while those evaluations remain incomplete.

## Dataset and dashboard

- Frozen pilot split: 48 training / 12 held-out prompts.
- Expanded `v2` split prepared: 256 training / 50 held-out prompts, matching
  OpenVerify's prompt counts. It has not been trained in this pilot.
- Original briefs, 128 train subjects and 25 held-out subjects, two formats
  each. All pilot split assignments are preserved.
- Paper-and-ink dashboard: reward, held-out reward, KL, sampled entropy,
  validity, token count, checkpoint scrubber, and all paired evaluation samples.
- 26 offline tests pass. Desktop and 390-pixel mobile interaction checks pass;
  no horizontal overflow or browser JavaScript errors were observed.

Training uses the verified free model ID and free checkpoint storage. A billing
usage query initially returned no finalized data, so a settled invoice total
has not been independently confirmed.
