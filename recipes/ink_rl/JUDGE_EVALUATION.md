# What the judge must demonstrate

Source: [OpenVerify, Scaling RL and Self-Verification for Open-Ended Tasks](https://open-verify.com/open-ended-rl/), reread December 28, 2026. Local source snapshot: `art-runs/research/open-ended-rl.txt`.

The article identifies coarse ratings and top-score ties as a bottleneck. Its tie metric is the fraction of rollout groups with a tied top score: about 33% in the first 50 steps, rising to 61% at step 800. Its method combines score-token probabilities, repeated evaluation and separate criteria. Its held-out evaluator is a different model (DeepSeek-V4.1-Flash), with 250 samples and three training seeds. Some showcase comparisons combine best-of-ten trained selection with a single base sample.

A continuous value can eliminate exact ties without measuring a real quality difference. We therefore measure noise and stability as well as ties. We do not interpret a zero tie rate as proof of a useful or fair reward.

The released [verifier implementation](https://github.com/OpenVerify-AI/Paint-RL/blob/218f586e784bc771a0f6c7fcf0b33d8ded868d37/verifier.py) is more precise than the blog's illustrative prompt: pairwise A–T expected grades, pointwise A–J sampled letters, low reasoning effort (0.2), temperature 1, 8,192 output tokens, images fitted within 448 pixels, three separately scored criteria, and four passes per pair with alternating image positions. The original criteria target watercolor; directly applying that technique criterion to this ink website is a domain mismatch.

`calibrate.py` loads the literal original prompt functions from that separately checked-out commit. It compares them with the ink adaptation on the same two site-owned reference anchors and a five-candidate group, with the released decoding/image/scale/repetition settings. Only the wording and domain criteria differ between these two calibration arms. The free 64K Inkling model ID and lower concurrency are operational differences from the release's default paid model endpoint.

| Concern | Measured test | Interpretation / action |
| --- | --- | --- |
| Coarse scores tie | Literal upstream A–J pointwise ratings versus A–T expected grades on the same five drawings; three independent trials | Compare top-tie frequency and ranking stability. The earlier four-drawing numeric 1–10 test is retained as a separate diagnostic, not presented as the released protocol. |
| Tiny differences are noise | Winner margin, twice its repeat standard error, repeat winner agreement, resolved-pair fraction | Suppress weak learning differences with a conservative uncertainty heuristic. |
| Better competitive samples saturate the scale | Exact and near-top tie rates, score saturation and within-group spread on every training batch | Logged through training; tie and resolved-pair curves are displayed separately from reward. |
| Score tokens are missing or mostly outside the returned probability mass | Missing-grade and low-observed-grade-mass test cases | Reject the score rather than using a written-grade fallback. |
| First/second image bias | Paired protocols swap positions; the final pointwise candidate has no opponent/slot cue. Independent request schedules are compared on fixed controls. | Pause for large paired batch order bias or failed schedule/repeatability controls. |
| Identical drawings receive different preferences | Identical-image controls, repeated scoring, image deduplication | Identical candidates receive equal rewards; the control audit checks scorer consistency. |
| Judge cannot recognize clear failures | Three fixed anchors, each against blank, dense scribble and wrong-subject controls | Each control margin must clear a declared threshold. These controls do not establish subtle artistic taste. |
| Evaluation selection is unfair | Same briefs, token budget and two samples per model; retain failures and all rollouts | No best-of-many trained versus single-base comparison. |
| Self-verification may share biases | Frozen same-family evaluation, visible unfiltered rollouts | This is not an independent human-preference benchmark or the article's external-evaluator replication. |

## Initial measured results (earlier protocol)

Fixed controls: 180 balanced comparisons across three anchors, three criteria where applicable, both positions, and three repeats. All control separations passed. Preference accuracy on obvious controls: 100%; mean signed position bias: 0.012; maximum criterion/control position bias: 0.071; identical-image score gap: 0.0053; mean repeat standard deviation: 0.0299.

On the fixed four-drawing same-prompt group, the actual pointwise judge tied at the top in 2/3 trials. The fine-grained verifier had no exact top ties and selected the same winner in 3/3 trials. However, its top-two margin was only 0.0213 versus a two-standard-error noise estimate of 0.0174. Five of six pairwise differences survived the conservative uncertainty rule; the top-two pair did not. This illustrates why breaking a tie is insufficient by itself.

These are small, same-family diagnostics without a human ordering for the close candidates. Passing them establishes basic behavior on the controls, not universal fairness or alignment with the site's artistic taste.

## Calibration and validation split

The reproducible PNG fixtures are in `fixtures/calibration` and `fixtures/validation`. They contain existing site art, locally generated base-policy drawings, and blank/scribble controls. No Pinterest artwork is used as a scored answer key. The initial validation anchors are first, unselected candidates from three other pre-update prompts. Once those exposed a failure, they became a challenge set for later protocol changes. `fixtures/final-validation` was fresh for pointwise temperature 1; `fixtures/lowtemp-validation` was newly generated after freezing temperature 0.3. `fixtures/provenance.json` records this sequence. The larger Pinterest-derived dataset also keeps training and evaluation reference URLs and exact subject briefs disjoint.

An early calibration control was corrected before use: the proposed wrong-subject image contained a computer, which was also the requested icon. That invalid label could penalize a reasonable judge. The corrected run uses an image without the requested objects and is saved separately in `art-runs/prompt-calibration-corrected`; the discarded report does not authorize training.

Calibration reports preserve every score, position and repeat. They do not preserve model reasoning text. A separate validation audit must pass before the new full run starts. Thresholds remain the ones declared below; they are not relaxed to make a preferred prompt pass. Prompt configuration is hashed and frozen for a run, and a different prompt or dataset requires a separately labeled experiment.

## Training safeguards

The original paired calibration used two independently sampled rounds, each covering both image positions and all three criteria: four passes, matching the released budget. It failed fresh validation: maximum order effect 0.1929 versus the declared 0.12 limit. A fixed-budget follow-up with eight observations per position confirmed an ink-craft effect of 0.1783 (two-SE estimate 0.0754). An explicit order-neutral wording revision reduced that effect but still measured 0.1244 on composition. Neither result authorized full training.

The candidate full recipe therefore grades **one image at a time**, using the same A–T probability expectation, low effort, 8,192-token budget, 448-pixel fitting and three ink criteria. No opponent image or slot label enters a scoring request. This removes that positional cue by construction. It is a pointwise adaptation of verification scaling, not the released pairwise tournament. Eight independent grades per criterion preserve the 120-request budget per five-candidate group. The same unchanged control thresholds apply, followed by fresh validation on three additional prompts and a repeated ranking diagnostic. The supervisor cannot launch training until these checks pass.

For each candidate pair, the learning margin is reduced by twice the estimated repeat standard error and a 0.005 floor. An unresolved pair contributes zero to the advantage; equal-and-opposite contributions keep each prompt group's advantages centered. This is a conservative heuristic, not a formal 95% confidence interval. Format-validity differences remain available as a learning signal. Pointwise held-out evaluation uses eight grades per criterion too, with cached base scores. It still uses the same model family, so independent human/external evaluation remains a limitation.

Fixed controls run before training and at every checkpoint. Large batch position bias or a failed control audit pauses training. The supervisor also repeats the fine-versus-pointwise diagnostic at checkpoints. Separate held-out evaluations run at checkpoints. The public dashboard exposes the protocol label, control results, fine/discrete diagnostic, ties, resolved pairs and real drawings. The full run is one training seed; the larger dataset does not make this a three-seed reproduction of the paper. Current held-out progress uses two samples per model and a ten-brief fixed probe, followed by all 50 briefs at the end. This is smaller than the paper's five samples per brief and uses a same-family evaluator until independent API access is available.

Declared gates: blank margin ≥0.30, scribble margin ≥0.20, wrong-subject fidelity margin ≥0.15 for every anchor; maximum criterion/control position effect ≤0.12; identical-image gap ≤0.10; mean repeat standard deviation ≤0.10; obvious-control preference rate ≥80%. During training, a batch mean first/second-position effect above 0.15 halts updates. These gates check failures and repeatability, not a universal ordering of subjective art.

Pointwise audit ordering measures differences between independently repeated request schedules; there is no first/second image inside a request. Single-call diagnostics use four repeats per schedule. The production audit below instead measures independent eight-grade averages, matching the training reward. The startup ranking diagnostic must resolve at least half of candidate pairs and reproduce its aggregate winner in at least two of three trials. These requirements were set before the pointwise results. Raw paired failures remain recorded rather than being relabeled as passes.

The grading harness locates the actual letter token after whitespace or Markdown wrappers and sums probability from distinct token forms of the same grade. It rejects missing or low-mass distributions instead of substituting a written score. Malformed responses receive at most two retries; more than 1% rejected grade attempts halts a batch/audit. Tests cover whitespace, bold formatting, duplicated grade spellings, missing probabilities and the retry bound. Score values and counters are saved, never model reasoning text.


## Temperature-1 pointwise results and next candidate

Single-image requests removed the opponent/slot cue, but temperature 1 still
failed the fixed repeat-consistency gates. On the three challenge anchors,
480 calls produced 99.4% obvious-control preference, maximum schedule effect
0.1711, identical-image gap 0.1195 and repeat variation 0.0606. On the three
then-fresh anchors, 482 calls (two rejected grade attempts) produced 100%
preference, maximum schedule effect 0.1255, identical gap 0.0657 and repeat
variation 0.0491. Both reports failed: thresholds remain 0.12 maximum scheduling
effect and 0.10 identical gap.

Its five-candidate ranking test had no exact fine top ties and coarse A–J top
ties in all three trials. However, the fine winner agreed only twice in three
trials; the top-two margin was 0.00148 against 0.01905 twice-standard-error noise.
Six of ten pairs were resolved. This is not evidence for a reliable top winner.

The next frozen candidate, `ink-pointwise-lowtemp-v1`, changes only sampling
temperature to **0.3**. This explicitly differs from upstream's temperature 1.
A single temperature-zero plumbing check was not used for training; the chosen
nonzero temperature retains a soft grade distribution. All six previous
anchors become challenge cases. Three newly sampled original training briefs
with Pinterest-derived modifiers form a fresh validation set; first candidates
are selected before scoring, with all five candidates from the first brief used
for ranking. No held-out evaluation subject or reference enters this calibration.
The unchanged control and ranking gates still determine whether training starts.


## Audit the reward actually used for training

Temperature 0.3 improved some cases but did not fix individual-call noise on the
rough kingfisher challenge. Its maximum schedule effect remained 0.1761; the
second three-anchor set passed at 0.0724. The failed single-call reports remain
failed and do not authorize training.

The production reward already averages **eight independent grades per image
and criterion**, then the three criteria. Its separate reliability audit tests
eight-grade averages rather than an individual draw: two independent blocks in
each request order, on each control/criterion. This is 1,920 API grade calls
per three-anchor set, or 5,760 across the nine anchors. It keeps the same judge,
prompt, image handling, temperature and numeric thresholds. Testing the actual
averaged estimator is a different measurement, not evidence that a single call
became reliable. The measurement plan was fixed before these new audit calls.

Startup requires all three production-audit reports plus the independent
three-trial ranking diagnostic. Checkpoint control audits use the same eight-grade
aggregation. Ranking diagnostics are repeated and reviewed throughout the run;
failure pauses the optimizer. The additional audit requests are outside the
768,000-call training-reward budget. Complete raw grades remain local for review.


The temperature-0.3 five-owl ranking diagnostic selected candidate 2 in all
three trials. Its fine top-tie rate was zero, versus 1/3 for coarse A–J grades;
both agreed on the aggregate winner. Six of ten pairs were resolved. The top-two
margin was 0.01291 against 0.00721 twice-standard-error noise. Scores were high
(roughly 0.94–0.99), so this does not establish broad aesthetic discrimination.
An assistant visual inspection made before scoring found candidate 2's book
shapes and owl silhouette relatively clear, while noting crowded book contours
in candidate 0 and nearly filled eyes in candidate 3. This is a qualitative
cross-check, not independent human ground truth or a calibrated taste benchmark.

The fresh single-call control audit still failed (maximum schedule effect
0.2303), concentrated in whether an owl-on-books image deserved partial credit
for a two-book-stacks-and-bridge request. All obvious-control margins passed.
That semantic ambiguity is retained in the production averaging test.


## Production reward validation result

The eight-grade reward passed all three independent control reports on
December 28, 2026, before the full training client was created.

| Set | API grade calls | Obvious-control preference | Max schedule effect | Identical gap | Repeat variation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original difficult cases | 1,922 | 100% | 0.0731 | 0.0291 | 0.0158 |
| Additional challenge cases | 1,921 | 100% | 0.0622 | 0.0211 | 0.0122 |
| New Pinterest-prompt cases | 1,920 | 100% | 0.1175 | 0.0175 | 0.0117 |

All blank/scribble/wrong-subject margin checks passed. Three malformed grade
attempts were rejected and retried across 5,763 requests (0.052%), below the
unchanged 1% limit. The combined identical-image gap was 0.0226 and mean repeat
variation 0.0132. The worst schedule effect, 0.1175, is close to the 0.12 cutoff;
checkpoint audits continue to enforce that same cutoff. This result validates
the averaged estimator on these controls, not individual calls, universal
fairness, or alignment with a human's artistic preferences. Earlier failed
reports remain failures. The full experiment started from base weights after
these checks and the repeated-ranking gate passed.


## Checkpoint-1 repeat check: paused

At 04:43:57 UTC, the repeated fixed-group ranking check resolved only **3/10
pairs**, below the unchanged 5/10 minimum, although it chose the same aggregate
winner in all three trials. Its top-two margin was 0.00957, against 0.00510
repeat noise (two SE) plus the 0.005 learning floor. All expected grades remained
high, around 0.94–0.98. Zero exact ties and a stable winner did not establish
sufficient discrimination across the group.

The supervisor interrupted training and marked the run paused for review. The
step-1 weights and optimizer state remain saved. The checkpoint control audit
was interrupted and is not counted as passed; no held-out evaluation for this
checkpoint has finished. The earlier startup passes remain historical evidence,
not permission to override this later failure. A separate DeepSeek held-out
judge would give an independent assessment, but does not by itself validate the
Inkling training-reward signal.
