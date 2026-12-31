> Historical scope: this probe used small icon/cover briefs. It does not establish a preferred format for the full-size v4 scenes and technical figures. See [the current recipe](NORMAL_ART_RECIPE.md).

# OpenVerify recipe versus this experiment

Sources: [blog](https://open-verify.com/open-ended-rl/),
[released code](https://github.com/OpenVerify-AI/Paint-RL/tree/218f586e784bc771a0f6c7fcf0b33d8ded868d37).
The checkout is pinned to `218f586e784bc771a0f6c7fcf0b33d8ded868d37`.

The current experiment is **not a reproduction**. In particular, its pointwise
judge, lower judge temperature and uncertainty-adjusted advantages are our
experimental changes, not requirements stated by OpenVerify. The first full
update is preserved, but training is paused. Its 30% resolved-pair diagnostic
missed our additional 50% threshold; that threshold is not in the study and the
failure does not establish that the original method fails.

| Aspect | Released OpenVerify setup | Paused ink run |
| --- | --- | --- |
| Drawing | `p5.brush` JavaScript rendered to a 512-square PNG | Native SVG path JSON; 660×246 covers and 56-pixel icons |
| Objective | Watercolor subject fidelity, technique, composition | Subject fidelity, ink craft, website composition |
| Policy | Inkling; blog says 2 Mini, released default is Small with a 2 Mini option | Free Inkling 2 Mini 64K endpoint |
| Reward | Five-way round robin; all ten pairs, three criteria, four position-swapped passes | One image at a time, three criteria, eight grades each |
| Score | Expected A–T grade probabilities | Expected A–T grade probabilities |
| Judge temperature | 1 | 0.3 |
| Advantages | Group-centered reward | Extra uncertainty subtraction and unresolved-pair filtering |
| Validity reward | 5% compile/nonblank gate + 5% code-length gate + 90% visual score | 10% schema/render gate + 90% visual score; invalid outputs get zero |
| Training size | 256 prompts; 800 × 8 × 5 = 32,000 drawings per seed | Same planned counts; only one 40-drawing update completed |
| Policy settings | LoRA 32, LR 4e-5, effort 0.7, temperature 1, 8,192-token default | Same rank/LR/effort/temperature, 16,384 tokens |
| Validation | 50 held-out prompts, five paintings each; DeepSeek; three seeds | 50 held-out prompts, two drawings each; same-family judge so far; one seed |
| Split | New subject/color/style combinations, with subjects shared across splits; released pool is tier 1 | Subject-disjoint; additional Pinterest-derived style features split by reference |

## What can be retained

Keeping the original image format, pairwise algorithm, four alternating passes,
temperature and optimization is a useful baseline. Changing the subject/style
briefs and the **wording** of the watercolor criterion to ink craft is a prompt
adaptation; replacing the tournament with a pointwise scorer is a method change.
The released renderer makes PNGs, so its output can be used as website images.
It does not directly produce the site's editable stroke data, and its square
canvas does not directly match the wide cover format. Those are integration
tradeoffs, not evidence that the RL algorithm must change.

The sources inspected do not prescribe our pointwise conversion, temperature
reduction, or 50% ranking gate. The original watercolor rubric explicitly
rewards washes and blending and penalizes mechanical outlines, so leaving every
word unchanged may optimize the wrong style. That possibility needs a test,
not an assumption that either format is better.

## What their evidence does and does not show

The main result uses a separate model and three training seeds, and compares
the verifier against a coarse judge under the same training configuration.
That is evidence for improved performance on their evaluated watercolor task.
It does not establish transfer to new subjects, a different medium, or this
website's preferences. Exact score ties disappearing also does not establish
that tiny score differences are repeatable or meaningful.

The blog's Christmas showcase selects the trained painting from ten candidates
but uses a single base-model sample; its progression gallery also selects best
examples. These pictures are not matched-sampling evidence by themselves.
Neither these limitations nor our failed judge gate prove overfitting. A useful
test needs matched sampling, fixed evaluation prompts, independent evaluation,
all failures retained, and eventual human preference checks.

## Fixed base-model feasibility screen

`original_recipe_probe.py` compares three preselected training briefs (quill and
inkwell icon, telescope and stars icon, lantern and book cover), five samples
each, with native paths versus the literal upstream `p5.brush` system prompt and
renderer. Both use the same base endpoint, seeds, 8,192-token cap, effort and
temperature. Only the user briefs ask for the website's ink style in the literal
p5 arm. This diagnostic makes no optimizer updates and uses no held-out prompts.

The released `PairwiseVerifier` is imported unchanged. One scoring arm retains
the literal watercolor rubric; another changes only rubric/domain prompt text
to ink. Both use four alternating passes, three criteria, A–T probabilities,
448-pixel fitting, low effort, 8,192 tokens and temperature 1. They score matched
format pairs and five-candidate p5 tournaments. The first fixed tournament is
repeated three times. Blank, identical-image and wrong-subject controls use the
lowest-index valid p5 sample per brief, not the highest-scoring sample.
Parser instrumentation counts probability-versus-fallback
grades without changing upstream return values. Missing renderings remain
failures; they are never silently replaced by better samples.

The plan is frozen before generation in the ignored run directory. This screen
can establish rendering feasibility, preliminary style fit, and reward behavior.
It cannot establish better or equal post-training quality. That requires a
matched training experiment with independent held-out evaluation.

```bash
python -m recipes.ink_rl.original_recipe_probe generate
python -m recipes.ink_rl.original_recipe_probe score
python -m recipes.ink_rl.original_recipe_probe report
```

A separate prompt-only generation arm replaces the watercolor role and painting
advice with ink instructions, while retaining the upstream API allowlist, square
canvas and renderer. It was specified after inspecting the first literal p5
output, which used broad gray washes despite the user brief. It reuses the exact
same native samples and keeps the original arm unchanged. This is exploratory
prompt adaptation, not untouched validation of that new prompt.

```bash
python -m recipes.ink_rl.original_recipe_probe generate --p5-prompt ink \
  --skip-native --out art-runs/original-format-ink-prompt-probe
# Copy the existing native sample folders into this separate run directory.
python -m recipes.ink_rl.original_recipe_probe score --p5-prompt ink \
  --out art-runs/original-format-ink-prompt-probe
```

Results are saved under `art-runs/original-format-probe/`; only final drawings,
code and numeric verdicts are retained, not model reasoning. This diagnostic is
not a second training job and does not appear in the public job selector.

## Completed feasibility results — 28 December 2026

There were 45 unique generations: 15 native, 15 literal p5, and 15 p5 with
ink-only system-prompt adaptations. The native samples were reused unchanged
when comparing the second p5 arm. All arms used the same three briefs, seeds,
base model, effort, temperature and 8,192-token cap. No optimizer updates ran.

| Generation arm | Valid | Failures | Mean output tokens, including failures |
| --- | --- | --- | --- |
| Native paths | 12/15 | One truncation, two invalid descriptions | 4,272 |
| Literal p5 watercolor system prompt | 6/15 | Nine truncations | 7,563 |
| p5 with ink system-prompt wording | 10/15 | Four truncations, one blank canvas | 6,653 |

These are renderer/schema validity counts, not aesthetic quality scores. The
render gates differ by format. The native arm's token cap here is lower than in
the paused full job. At actual 56-pixel icon size, all seven valid icons from the
prompt-adapted p5 arm fell below the upstream blank detector's grayscale standard
deviation threshold of 6 (mean 3.55). They were also visibly faint on inspection.
That is a useful deployment-size warning, not a validated perceptual metric.

The unchanged upstream pairwise method made **1,320 scoring calls** across the
two generation comparisons and two rubric wordings. There were zero failed calls
and all **2,640 score tags** used probabilities; no parser fallback was observed.

| p5 generation arm / judging rubric | Both-valid matched pairs | p5 wins / native wins | Same winner over three tournaments |
| --- | --- | --- | --- |
| Literal p5 / literal watercolor rubric | 4 | 4 / 0 | 2/3 |
| Literal p5 / ink wording only | 4 | 0 / 4 | 3/3 |
| Ink-prompt p5 / literal watercolor rubric | 9 | 1 / 8 | 2/3 |
| Ink-prompt p5 / ink wording only | 9 | 0 / 9 | 3/3 |

Failures reduce the number of valid comparisons; these win counts apply only to
the both-valid subset. The first repeated p5 tournaments had only two valid
drawings in the literal arm and three in the adapted arm, rather than five.
The results are correlated within just three briefs and are not an independent
human preference evaluation. They do not establish a population win rate or
post-training superiority.

In both ink-rubric runs, every blank/control criterion margin exceeded 0.526 and
every wrong-subject fidelity margin exceeded 0.566. Across all four arms, the
largest position-balanced identical-image gap was 0.0168. Raw single-slot
effects were much larger (up to 0.404); this is why averaging the specified
position swaps matters. A raw-call bias cutoff and reliability of the final
balanced reward are different measurements. The small test does not certify the
judge as generally fair.

One original-rubric control gave a wrong-subject image a slightly higher overall
score even while its fidelity score was lower: watercolor technique outweighed
the fidelity advantage. Changing only rubric wording reversed all four original
p5-versus-native matched preferences. This demonstrates an objective mismatch
for ink, not evidence that OpenVerify overfit its watercolor task.

**Interpretation:** retain the original paired verifier as a baseline and adapt
its task/rubric prompts. The current evidence does not favor switching the
website's art representation to p5. A larger, matched training comparison with
independent held-out evaluation is needed to judge learning performance. The
existing full job remains paused; these results do not silently replace its
judge or override its stop state.

Local evidence: `art-runs/recipe-comparison-results.json` and the portable,
all-samples gallery `art-runs/recipe-format-comparison.html`.
