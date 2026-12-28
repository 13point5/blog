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

In progress: resuming the smoke checkpoint to 12 total steps, with eight visual
scoring requests in flight. Model, seed, optimizer, rank, sample count and token
budget remain unchanged. Equal-sample held-out evaluation and adapter export
follow the pilot. No quality improvement is claimed from the smoke test.
