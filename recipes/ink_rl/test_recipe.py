"""Offline checks for rendering, reward correctness and the trainer's token mask."""

import asyncio
import json
from types import SimpleNamespace

import pytest

from . import art, prompts
from .run import (centered_advantages, enforce_free_price, enforce_free_storage,
                  make_datum, rewards_for)
from .verifier import FREE_MODEL, Verifier, expected_score


def drawing(**changes):
    data = dict(viewBox="0 0 56 56", description="A small open book.",
                strokes=["M28 16Q19 9 5 11L4 41Q19 39 28 46Q37 39 52 40L51 10Q37 9 28 16V45",
                         "M10 20q7-1 13 2M34 21q6-3 12-3"])
    data.update(changes)
    return json.dumps(data)


def test_render_preserves_data_and_has_visible_ink():
    result = art.render(drawing(description='Book <script>alert(1)</script>'), "icon")
    assert result.png.startswith(b"\x89PNG")
    assert 0.002 < result.ink_fraction < 0.45
    assert '<script>' not in result.svg
    assert result.data["description"].startswith("Book")


@pytest.mark.parametrize("changes", [
    {"strokes": ['M0 0"/><script>alert(1)</script>']},
    {"strokes": ["M-100 -100L900 900"]},
    {"strokes": ["M"]},
    {"strokes": ["M1 1"]},
    {"strokes": []},
    {"strokes": ["M1 1L1.01 1.01"]},
    {"viewBox": "0 0 10000000 10000000"},
    {"description": 123},
    {"script": "fetch('/secret')"},
])
def test_rejects_unsafe_invalid_blank_or_out_of_bounds_art(changes):
    with pytest.raises(ValueError):
        art.render(drawing(**changes), "icon")


def test_train_and_holdout_are_subject_disjoint_and_deterministic():
    train, heldout = prompts.dataset("train"), prompts.dataset("heldout")
    assert {x["subject"] for x in train}.isdisjoint({x["subject"] for x in heldout})
    assert len({x["id"] for x in train + heldout}) == 60
    assert train == prompts.dataset("train")
    assert {x["kind"] for x in train} == {"cover", "icon"}


def test_expanded_dataset_has_256_50_without_pilot_split_leakage():
    train, heldout = prompts.dataset("train", "v2"), prompts.dataset("heldout", "v2")
    assert (len(train), len(heldout)) == (256, 50)
    assert len({x["prompt"] for x in train + heldout}) == 306
    assert {x["subject"] for x in train}.isdisjoint({x["subject"] for x in heldout})
    assert train[:48] == prompts.dataset("train")
    assert heldout[:12] == prompts.dataset("heldout")


def test_dashboard_keeps_probe_cohort_and_absent_metrics(tmp_path):
    from .dashboard import collect
    (tmp_path / "dashboard.json").write_text(json.dumps({"runs": ["run"], "probe_size": 4}))
    run = tmp_path / "run"
    run.mkdir()
    (run / "metrics.jsonl").write_text(json.dumps(dict(step=1, rewards=[.2,.8], valid=2, total=2))+'\n{"step":')
    (run / "evaluation.json").write_text(json.dumps(dict(checkpoint={"step":1}, expected_prompts=12,
        results=[dict(id=f"heldout-{i}",base_rewards=[.5,.5],trained_rewards=[.8,.8] if i<4 else [0,0])
                 for i in range(12)])))
    state = collect(tmp_path)
    assert len(state["steps"]) == 1  # Ignore the partial live write.
    assert "kl_base_k3" not in state["steps"][0]
    evaluation = state["evaluations"][0]
    assert evaluation["reward"] == pytest.approx(.8)
    assert evaluation["full_reward"] == pytest.approx(.8 / 3)
    assert evaluation["prompts"] == 4 and evaluation["full_prompts"] == 12
    assert evaluation["kl_base_k3"] is None
    assert len(state["evaluation_rollouts"][1]) == 12


def test_dashboard_assets_deny_secrets_traversal_and_symlinks(tmp_path):
    from .dashboard import asset_path
    root = tmp_path / "art-runs"
    root.mkdir()
    (root / "art.svg").write_text("<svg/>")
    (root / "config.json").write_text('{}')
    (tmp_path / "outside.svg").write_text("private")
    (root / "link.svg").symlink_to(tmp_path / "outside.svg")
    assert asset_path(root, "art.svg") == root / "art.svg"
    assert asset_path(root, "config.json") is None
    assert asset_path(root, "../outside.svg") is None
    assert asset_path(root, "link.svg") is None


def test_rl_alignment_masks_prompt_but_trains_first_generated_token():
    sequence = SimpleNamespace(tokens=[20, 21, 22], logprobs=[-1.0, -2.0, -3.0])
    data = make_datum([10, 11, 12], sequence, 0.4)
    assert data.model_input.to_ints() == [10, 11, 12, 20, 21]
    assert list(data.loss_fn_inputs["target_tokens"].data) == [11, 12, 20, 21, 22]
    assert list(data.loss_fn_inputs["advantages"].data) == pytest.approx([0, 0, .4, .4, .4])
    assert list(data.loss_fn_inputs["logprobs"].data) == [0, 0, -1, -2, -3]
    with pytest.raises(ValueError):
        make_datum([10], SimpleNamespace(tokens=[20], logprobs=None), 0.4)


def test_centered_rewards_and_constant_group():
    assert centered_advantages([0, .5, 1]) == [-.5, 0, .5]
    assert centered_advantages([.5] * 4) == [0] * 4


def test_no_discrete_grade_fallback():
    with pytest.raises(ValueError, match="missing grade distribution"):
        expected_score("<score_A> A </score_A>", None, None, "<score_A>")


def test_expected_grade_uses_probability_mass():
    import math
    tokens = ["<score_A>", " A", "</score_A>"]
    probabilities = [[("<score_A>", 0)], [(" A", math.log(.75)), (" T", math.log(.25))],
                     [("</score_A>", 0)]]
    assert expected_score("<score_A> A </score_A>", tokens, probabilities, "<score_A>") == .75


def test_tournament_scores_both_orders_on_all_three_criteria():
    verifier = object.__new__(Verifier)
    verifier.semaphore = asyncio.Semaphore(2)
    verifier.compare = lambda request, a, b, criterion: (float(a), float(b))
    scores, calls = asyncio.run(verifier.score("test", [b"0", b"1", b"0.5"]))
    assert scores == [0, 1, .5]
    assert len(calls) == 18  # 3 pairs × 2 orders × 3 criteria
    assert sum(v["a"] == 0 and v["b"] == 1 for v in calls) == 3
    assert sum(v["a"] == 1 and v["b"] == 0 for v in calls) == 3


def test_no_invented_score_for_single_valid_drawing():
    rewards, _ = asyncio.run(rewards_for(None, "test", [None, SimpleNamespace(png=b"x")]))
    assert rewards == [0, .1]


def test_duplicate_images_cannot_receive_different_rewards():
    drawings = [SimpleNamespace(png=b"same image")] * 4
    rewards, metadata = asyncio.run(rewards_for(None, "test", drawings))
    assert rewards == [.1] * 4
    assert metadata["unique_groups"] == [[0, 1, 2, 3]]


def test_sampler_uses_a_distinct_reproducible_seed_per_candidate(tmp_path):
    from .run import sample
    import tinker

    seeds = []

    class Sampler:
        async def sample(self, prompt, num_samples, sampling_params):
            assert num_samples == 1
            seeds.append(sampling_params.seed)
            return SimpleNamespace(sequences=[SimpleNamespace(tokens=[1], stop_reason="stop")])

    class Renderer:
        def build_generation_prompt(self, *args, **kwargs):
            return tinker.ModelInput.from_ints([1])

        def get_stop_sequences(self):
            return [2]

        def parse_response(self, tokens):
            return {"role": "assistant", "content": drawing()}, SimpleNamespace(is_stop_sequence=True)

    item = dict(id="seed-test", kind="icon", prompt="Draw a book")
    asyncio.run(sample(Sampler(), Renderer(), item, 4, 2048, 18, tmp_path, "test"))
    assert seeds == [1800, 1801, 1802, 1803]


def test_free_price_and_storage_guards():
    row = dict(tinker_id=FREE_MODEL, prefill="$0.00", cached_prefill="$0.00",
               sample="$0.00", train="$0.00")
    assert enforce_free_price([row]) == row
    with pytest.raises(RuntimeError):
        enforce_free_price([{**row, "sample": "$0.50"}])
    with pytest.raises(RuntimeError):
        enforce_free_price([])
    storage = SimpleNamespace(effective_rate_usd_per_gigabyte_month=0, data=[])
    assert enforce_free_storage(storage)["rate"] == 0
    storage.effective_rate_usd_per_gigabyte_month = .1
    with pytest.raises(RuntimeError):
        enforce_free_storage(storage)


@pytest.mark.parametrize("scores, updates, checkpoint_evals", [
    ([.2, .8], 1, False), ([.5, .5], 0, False), ([.2, .8], 2, True)])
def test_offline_training_update_and_resumable_checkpoint(tmp_path, monkeypatch, scores, updates, checkpoint_evals):
    """Exercise the trainer boundary without a credential or any network call."""
    from . import run
    import tinker

    calls = []

    def completed(value):
        future = asyncio.get_running_loop().create_future()
        future.set_result(value)
        return future

    class Client:
        def save_weights_and_get_sampling_client(self):
            return completed(object())

        def forward_backward(self, data, loss_fn):
            calls.append(("backward", loss_fn, len(data)))
            assert data[0].loss_fn_inputs["advantages"].data[-1] < 0
            assert data[1].loss_fn_inputs["advantages"].data[-1] > 0
            return completed(None)

        def optim_step(self, params):
            calls.append(("optimizer", params.learning_rate))
            return completed(None)

        def save_state(self, name, ttl_seconds):
            return completed(SimpleNamespace(path=f"tinker://test/weights/{name}"))

        def save_weights_for_sampler(self, name, ttl_seconds):
            return completed(SimpleNamespace(path=f"tinker://test/sampler_weights/{name}"))

    class Service:
        def __init__(self, **kwargs):
            pass

        def create_lora_training_client(self, model, rank, seed):
            assert model == FREE_MODEL
            return completed(Client())

        def create_sampling_client(self, base_model):
            class Reference:
                def compute_logprobs(self, prompt, prompt_logprobs_last_n):
                    return completed([None, None, -1.2, -2.2])
            return completed(Reference())

        def close(self, status):
            calls.append(("close", status))
            return completed(None)

    class FakeVerifier:
        def __init__(self, **kwargs):
            pass

        async def score(self, request, images):
            return scores, []

        def close(self):
            pass

    async def fake_sample(sampler, renderer, item, count, tokens, seed, root, source):
        seqs = [SimpleNamespace(tokens=[20, 21], logprobs=[-1., -2.])] * count
        drawings = [SimpleNamespace(png=f"fixture {i}".encode()) for i in range(count)]
        records = [(root / str(i), dict(valid=True, source="offline test")) for i in range(count)]
        return tinker.ModelInput.from_ints([10, 11]), seqs, drawings, records

    async def fake_evaluate(args):
        saved = json.loads(Path(args.checkpoint).read_text())
        calls.append(("evaluate", saved["step"], args.eval_limit))

    monkeypatch.setattr(run.tinker, "ServiceClient", Service)
    monkeypatch.setattr(run.tinker, "AdminClient", lambda: SimpleNamespace(
        get_current_checkpoint_storage_usage=lambda: completed(SimpleNamespace(
            effective_rate_usd_per_gigabyte_month=0, data=[]))))
    monkeypatch.setattr(run, "get_renderer", lambda *args: object())
    monkeypatch.setattr(run, "get_tokenizer", lambda *args: object())
    monkeypatch.setattr(run, "Verifier", FakeVerifier)
    monkeypatch.setattr(run, "sample", fake_sample)
    monkeypatch.setattr(run, "evaluate", fake_evaluate)
    from pathlib import Path
    args = SimpleNamespace(out=str(tmp_path), steps=2 if checkpoint_evals else 1,
                           group_size=2, seed=17, max_tokens=8192, resume=None,
                           concurrency=1, checkpoint_every=1,
                           evaluate_checkpoints=checkpoint_evals,
                           baseline_dir=str(tmp_path / "base"), eval_limit=4)
    run.write_json(tmp_path / "base" / "baseline.json", run.evaluation_config(args))
    asyncio.run(run.train(args, {}))
    expected = []
    for step in range(1, args.steps + 1):
        if updates:
            expected.extend([("backward", "importance_sampling", 2), ("optimizer", 4e-5)])
        if checkpoint_evals:
            expected.append(("evaluate", step, 4 if step < args.steps else None))
    assert calls == expected + [("close", "success")]
    manifest = json.loads((tmp_path / "checkpoint.json").read_text())
    assert manifest["step"] == args.steps
    assert manifest["optimizer_steps"] == updates
    assert manifest["model"] == FREE_MODEL
    assert "sampler_weights" in manifest["sampler_path"]
    status = "complete" if updates else "no_learning_signal"
    assert json.loads((tmp_path / "status.json").read_text())["status"] == status


def test_distribution_diagnostics_match_known_probabilities():
    from .run import distribution_metrics
    import math
    import tinker

    class Reference:
        async def compute_logprobs(self, prompt, prompt_logprobs_last_n):
            return [None, math.log(.25), math.log(.5)]

    sequence = SimpleNamespace(tokens=[2, 3], logprobs=[math.log(.5), math.log(.25)])
    metrics = asyncio.run(distribution_metrics(Reference(), tinker.ModelInput.from_ints([1]), [sequence]))
    assert metrics["entropy_estimate"] == pytest.approx(-math.log(.125)/2)
    assert metrics["kl_base_k3"] == pytest.approx(.25)
    assert metrics["diagnostic_tokens"] == 2
