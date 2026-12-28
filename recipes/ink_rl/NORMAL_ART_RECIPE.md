# Full-size art and technical figures

## Current experiment

The task is normal artwork like the blog's larger Hogwarts, library and research
illustrations, plus diagrams the user would actually request. It is not tiny,
uniformly thick icon generation. The initial v4 run is a 64-update experiment,
not a claim that training has completed or improved visual quality.

| Setting | Current value |
|---|---|
| Base policy and continuous judge | `thinkingmachines/Inkling-2-Mini:peft:65536:free` |
| Data | 256 train / 50 held-out; 16 domains |
| Balance | 128 technical / 128 illustration training briefs |
| Output | 960×640 vector paths, fills, real text; SVG and PNG |
| Generation | Temperature 1, effort 0.7, max 32,768 tokens |
| Training | LoRA rank 32, LR 4e-5, group-centered importance sampling |
| Initial budget | 64 updates; 4 briefs × 5 candidates per update |
| Judge | Pairwise, 3 criteria, expected A–T grades, temperature 1 |
| Pair repetitions | Each order twice: 4 passes per pair, 120 calls per 5-candidate group |
| Evaluation | Fixed 8-brief diverse cohort at step 1/every 4; full 50 at end |
| Comparison | 2 samples from each model, all attempts retained |

Technical domains are reward/training curves, statecharts, flowcharts, systems,
databases, chips, mathematics and geometry. Illustration domains are Hogwarts,
books, cafés, animals, flowers, desks, landscapes and scientific objects.
Every chart is explicitly synthetic. Train and held-out scenarios differ, but
domains remain shared: this is not a domain-out-of-distribution benchmark.
A read-only semantic audit identified and corrected missing graph inputs,
failure/retry paths, mismatched subject claims and a near-duplicate courtyard.

The held-out order is fixed and interleaved. Its first eight briefs cover curves,
Hogwarts, states, cafés, databases, animals, geometry and desks. Prompt hashes
freeze the generation wording in the baseline cache and resume manifest.

## Judge checks

Two separate assistant contexts reviewed 12 blinded comparisons each: eight
real preview pairs, a wrong-value chart, a blank image, identical images, and
one repeated comparison in the opposite order. Reviewers saw PNGs and briefs,
not generators, checkpoints, source code or each other's judgments. Both then
reinspected the unchanged images under an explicit layout addendum.

They agreed on 7/8 real pairs and were consistent on the reversed repeat.
Reviewer A passed 3/3 controls; reviewer B passed 2/3, incorrectly describing an
identical chart as blank. That failure is retained. A third fresh reviewer
correctly tied the identical pair, caught the wrong chart value, tied the two
real reward plots, and preferred the clearer geometry drawing. The reviewers
share a model family and may share mistakes. This is a small calibration panel,
not an independent human benchmark or an unattended judging service.

The continuous Tinker judge passed 96 balanced, repeated control comparisons:

- Wrong-data margin: 0.592; reversed-arrow margin: 0.825.
- Text-collision margins: 0.829 on both chart and state fixtures.
- Maximum measured position effect: 0.092; identical-image gap: 0.001.
- Repeat standard deviation: 0.012; control discrimination: 100%.
- Grade-format rejections: 0/96.

On the actual previews its preferences matched each assistant on 7/8 pairs,
including the invalid café tie: 6/7 when considering only valid pairs. The only
preference disagreement was between two numerically correct reward plots.
These measurements support trying the judge, not assuming it is flawless.

Layout is explicit in generation prompts, dataset instructions, the visual
communication criterion and reviewer flags. Check text staying inside its
container with padding; text-text collisions; arrows or construction lines
through text; clipped labels/equations; unreadable text; and ambiguous node/row
attachments. Severe communication failures cannot be compensated by decoration.

## Initial preview and limitations

A 16K-token diagnostic produced 4/16 valid drawings. A separate 32K preview
produced 14/16 valid drawings; both café attempts failed, one on geometry and one
on truncation. Neither result is a trained-model evaluation. No failed drawing
was quietly replaced. Native vector rendering supports technical text; the
older p5 comparison involved different tiny-art briefs and is not evidence that
vectors are superior for this new task.

The API judge is from the same family as the policy, so held-out reward can still
reflect shared biases. Assistant review gives a separate model-family check,
not a guaranteed aesthetic oracle. Broad illustration quality is initially weak
in anatomy, natural detail and scene depth despite high diagram validity.

## Operation

`full-job.example.json` and `full-dashboard.example.json` describe the current
job. The supervisor rechecks free pricing, preserves checkpoints, retries
bounded transient failures, and halts on judge/contract/billing failures. It
requires the current full-size numerical API audit; a panel summary cannot
substitute. Checkpoint controls continue during training. The old additional
50%-resolved ranking gate and uncertainty filtering are disabled for this
pairwise experiment, rather than inherited from another objective.

An hourly task checks progress, reviews failures and can use fresh blinded
subagents on checkpoints. Local processes require the Cloud computer to remain
available; the public Site and its last published data are durable. A stale
heartbeat is displayed as waiting, not evidence of continuing training.

Use the checked-in modules to regenerate audits and review packets. Secrets are
read from private files. Do not commit API credentials, raw logs, adapters or
unredacted provider responses.
