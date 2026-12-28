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


@pytest.mark.parametrize("scores, updates, checkpoint_evals, prompts_per_step", [
    ([.2, .8], 1, False,1), ([.5, .5], 0, False,1), ([.2, .8], 2, True,1), ([.2,.8],1,False,2)])
def test_offline_training_update_and_resumable_checkpoint(tmp_path, monkeypatch, scores, updates, checkpoint_evals, prompts_per_step):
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
            for i in range(0,len(data),2):
                assert data[i].loss_fn_inputs['advantages'].data[-1]<0
                assert data[i+1].loss_fn_inputs['advantages'].data[-1]>0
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
            self.calls=0

        async def score(self, request, images):
            self.calls+=1
            if prompts_per_step>1:return ([.1,.3] if self.calls==1 else [.7,.9]),[]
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
        run.write_json(Path(args.out)/"evaluation.json",dict(results=[
            dict(base_rewards=[.5,.5],trained_rewards=[.6,.6])]))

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
                           group_size=2, prompts_per_step=prompts_per_step, seed=17, max_tokens=8192, resume=None,
                           concurrency=1, checkpoint_every=1,
                           evaluate_checkpoints=checkpoint_evals,
                           baseline_dir=str(tmp_path / "base"), eval_limit=4)
    run.write_json(tmp_path / "base" / "baseline.json", run.evaluation_config(args))
    asyncio.run(run.train(args, {}))
    expected = []
    for step in range(1, args.steps + 1):
        if updates:
            expected.extend([("backward", "importance_sampling", 2*prompts_per_step), ("optimizer", 4e-5)])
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


def test_continuous_scores_do_not_turn_noise_into_learning():
    from .run import reliable_advantages
    for rounds in ([[.8001,.8],[.7999,.8]], [[.80001,.8],[.80001,.8]]):
        advantages,resolved=reliable_advantages(rounds)
        assert advantages==[0,0] and resolved==0
    advantages,resolved=reliable_advantages([[.9,.7],[.91,.71]])
    assert advantages[0]>0 and advantages[1]<0
    assert sum(advantages)==pytest.approx(0) and resolved==1


def test_fine_grades_resolve_a_modal_tie_without_claiming_correctness():
    from .verifier import grade_details
    import math
    tokens=['<score_A>',' A','</score_A>']
    p1=[[],[(' A',math.log(.7)),(' B',math.log(.3))],[]]
    p2=[[],[(' A',math.log(.6)),(' B',math.log(.4))],[]]
    assert grade_details(tokens,p1,'<score_A>')[0]==grade_details(tokens,p2,'<score_A>')[0]
    assert expected_score('',tokens,p1,'<score_A>')>expected_score('',tokens,p2,'<score_A>')
    with pytest.raises(ValueError,match='probability mass'):
        grade_details(tokens,[[],[(' A',math.log(.1))],[]],'<score_A>')


def test_judge_audit_rejects_first_position_bias_and_no_discrimination():
    from .judge_audit import summarize
    def rows(biased=False,constant=False):
        result=[]
        for control in ['blank','scribble','wrong_subject','identical']:
            for order in [0,1]:
                for repeat in range(3):
                    good,other=(.9,.9) if control=='identical' else (.9,.1)
                    if constant:good=other=.9
                    if biased:
                        good=.99 if order==0 else .6
                        other=.6 if order==0 else .99
                    result.append(dict(anchor='test',control=control,criterion='Subject fidelity',
                        order=order,repeat=repeat,good=good,other=other))
        return result
    assert summarize(rows())['passed']
    assert not summarize(rows(biased=True))['passed']
    assert not summarize(rows(constant=True))['passed']


def test_baseline_recovery_preserves_failures_and_requires_complete_assets(tmp_path):
    from .run import baseline_record_complete,write_json
    item={'id':'heldout-test','prompt':'a small tree'}
    record=tmp_path/item['id']/'base-00'/'record.json'
    write_json(record,dict(prompt=item['prompt'],source='base',valid=False,error='truncated response'))
    assert baseline_record_complete(tmp_path,item,0)
    assert not baseline_record_complete(tmp_path,item,1)
    write_json(record,dict(prompt=item['prompt'],source='base',valid=True))
    assert not baseline_record_complete(tmp_path,item,0)
    for suffix in ('json','svg','png'):(record.parent/f'art.{suffix}').write_text('fixture')
    assert baseline_record_complete(tmp_path,item,0)
    assert not baseline_record_complete(tmp_path,{**item,'prompt':'a different subject'},0)


@pytest.mark.parametrize('status,log,allowed',[
    ('running','',True),
    ('interrupted','Stopped: ConnectError: connection lost',True),
    ('interrupted','Stopped: ValueError: insufficient observed grade probability mass',False),
    ('interrupted','Stopped: RuntimeError: Free model pricing changed',False),
    ('interrupted','Stopped: ValueError: configuration differs',False),
    ('judge check failed','Stopped: TimeoutError',False),
    ('complete','',False),
    ('no_learning_signal','',False),
])
def test_supervisor_never_retries_judge_or_billing_failures(status,log,allowed):
    from .supervise import retryable
    assert retryable(status,log) is allowed


def test_resume_chooses_last_durable_checkpoint_not_unfinished_batch(tmp_path):
    from .supervise import checkpoint_candidate
    from .run import write_json
    write_json(tmp_path/'full-run-001'/'checkpoint.json',dict(step=8))
    write_json(tmp_path/'full-run-002'/'status.json',dict(attempted_step=11))
    assert checkpoint_candidate(tmp_path,['full-run-001','full-run-002'])==tmp_path/'full-run-001'/'checkpoint.json'


def test_pinterest_briefs_preserve_subject_and_reference_holdouts():
    train=prompts.dataset('train','v3');heldout=prompts.dataset('heldout','v3')
    assert (len(train),len(heldout))==(256,50)
    assert {r['subject'] for r in train}.isdisjoint(r['subject'] for r in heldout)
    assert {r['style_reference'] for r in train}.isdisjoint(r['style_reference'] for r in heldout)
    assert {r['source_url'] for r in train}.isdisjoint(r['source_url'] for r in heldout)
    assert all('pinterest.com/' in r['source_url'] for r in train+heldout)
    assert [r['id'] for r in train]==[r['id'] for r in prompts.dataset('train','v2')]
    assert all(a['prompt']!=b['prompt'] for a,b in zip(train,prompts.dataset('train','v2')))


def test_upstream_protocol_image_fit_and_grading_are_explicit():
    from .verifier import protocol_spec,protocol_hash,fitted_png
    import io
    from PIL import Image
    spec=protocol_spec('openverify-ink-v2')
    assert (spec['max_tokens'],spec['effort'],spec['temperature'],spec['image_size'])==(8192,'low',1,448)
    assert spec['discrete_scale']=='A-J' and spec['fine_scale']=='A-T'
    assert 'T means' not in spec['single_note']
    assert protocol_hash('v1')!=protocol_hash('openverify-ink-v2')
    data=io.BytesIO();Image.new('RGB',(660,246)).save(data,format='PNG')
    fitted=Image.open(io.BytesIO(fitted_png(data.getvalue(),448)))
    assert fitted.width==448 and abs(fitted.width/fitted.height-660/246)<.02


def test_pointwise_reward_repeats_keep_opponents_out_of_requests():
    from .verifier import Scores,protocol_spec
    verifier=object.__new__(Verifier);verifier.spec=protocol_spec('openverify-pointwise-v1')
    verifier.criteria=verifier.spec['criteria'];verifier.repeats=8;verifier.semaphore=asyncio.Semaphore(3)
    seen=[]
    def single(request,image,criterion):
        seen.append((request,image,criterion[0]))
        return Scores([float(image)],[float(image)],[1.])
    verifier.single_score=single
    drawings=[SimpleNamespace(png=b'.2'),SimpleNamespace(png=b'.8'),None]
    rewards,metadata=asyncio.run(rewards_for(verifier,'one brief',drawings))
    assert rewards==pytest.approx([.28,.82,0])
    assert len(seen)==2*3*8
    assert all(isinstance(image,bytes) for _,image,_ in seen)
    assert all(row['b'] is None and len(row['scores'])==1 for row in metadata['comparisons'])
    assert len(metadata['round_rewards'])==8
    assert all(values==pytest.approx(rewards) for values in metadata['round_rewards'])


def test_single_image_expected_grade_payload_has_no_second_image(monkeypatch):
    from .verifier import protocol_spec
    from llm_verifier import fine_grained_reward as fgr
    import io,math
    from PIL import Image
    verifier=object.__new__(Verifier);verifier.spec=protocol_spec('openverify-pointwise-v1');verifier.client=object()
    png=io.BytesIO();Image.new('RGB',(56,56)).save(png,format='PNG')
    def call(client,prompt,model,images):
        assert len(images)==1
        assert 'Trajectory A' not in prompt and 'Trajectory B' not in prompt
        assert '<score_A>' not in prompt and '<score_B>' not in prompt
        assert model==FREE_MODEL
        return '<score> A </score>',['<score>',' A','</score>'],[[],[(' A',math.log(.8)),(' T',math.log(.2))],[]]
    monkeypatch.setattr(fgr,'call_deepseek',call)
    scores=verifier.single_score('a tree',png.getvalue(),('Fidelity','Check the subject.'))
    assert scores[0]==pytest.approx(.8)


def test_grade_mass_includes_distinct_whitespace_token_variants():
    from .verifier import grade_details
    import math
    modal,mass=grade_details(['<score>',' A','</score>'],
        [[],[('A',math.log(.35)),(' A',math.log(.35)),(' B',math.log(.2))],[]],'<score>')
    assert modal==1 and mass==pytest.approx(.9)


def test_grade_distribution_follows_separate_whitespace_to_actual_letter():
    from .verifier import grade_details
    import math
    tokens=['<score>',' ','A',' </score>']
    probabilities=[[],[(' ',math.log(.95)),(' A',math.log(.05))],
                   [('A',math.log(.8)),('T',math.log(.2))],[]]
    assert grade_details(tokens,probabilities,'<score>')[1]==pytest.approx(1)
    assert expected_score('',tokens,probabilities,'<score>')==pytest.approx(.8)
    with pytest.raises(ValueError,match='probability mass'):
        grade_details(['<score>',' ','</score>'],[[],[(' ',0)],[]],'<score>')


def test_grade_distribution_reads_bold_letter_probability_not_markup():
    from .verifier import grade_details
    import math
    tokens=['<score>',' **','A','**',' </score>']
    probabilities=[[],[(' **',0)],[('A',math.log(.8)),('T',math.log(.2))],[],[]]
    assert grade_details(tokens,probabilities,'<score>')[1]==pytest.approx(1)
    assert expected_score('',tokens,probabilities,'<score>')==pytest.approx(.8)


def test_malformed_grade_retries_are_bounded_and_never_invent_scores(monkeypatch):
    from .verifier import GradeError
    from llm_verifier import fine_grained_reward as fgr
    import threading
    verifier=object.__new__(Verifier);verifier.client=object();verifier.stats_lock=threading.Lock()
    verifier.request_count=verifier.rejected_grades=0
    monkeypatch.setattr(fgr,'call_deepseek',lambda *a,**k:('<score> A </score>',None,None))
    with pytest.raises(GradeError):verifier.graded_request('test',[b'image'],('<score>',))
    assert verifier.request_count==3 and verifier.rejected_grades==3


def test_pointwise_base_scores_stay_fixed_and_failures_are_retained(tmp_path):
    from .run import independent_evaluation_rewards
    class Judge:
        protocol='openverify-pointwise-v1';spec={'mode':'pointwise'};repeats=8
        def __init__(self):self.calls=[]
        async def score(self,request,images):
            self.calls.append(list(images))
            return [float(v) for v in images],[]
    judge=Judge();drawings=[SimpleNamespace(png=b'.2'),None,SimpleNamespace(png=b'.8'),SimpleNamespace(png=b'.9')]
    cache=tmp_path/'base-scores.json'
    first,_=asyncio.run(independent_evaluation_rewards(judge,'brief',drawings,cache))
    second,_=asyncio.run(independent_evaluation_rewards(judge,'brief',drawings,cache))
    assert first==second==pytest.approx([.28,0,.82,.91])
    assert judge.calls==[[b'.2'],[b'.8',b'.9'],[b'.8',b'.9']]
    with pytest.raises(ValueError,match='cache input changed'):
        asyncio.run(independent_evaluation_rewards(judge,'changed brief',drawings,cache))


def test_startup_gate_rejects_failures_stale_protocols_and_weak_rankings():
    from .supervise import review_startup, startup_approval_current
    from .judge_audit import summarize, JudgeAuditError
    from .verifier import protocol_hash
    protocol='ink-pointwise-lowtemp-v1';fingerprint=protocol_hash(protocol)
    rows=[dict(anchor='test',control=control,criterion='Subject fidelity',order=order,
               repeat=repeat,good=.9,other=.9 if control=='identical' else .1)
          for control in ('blank','scribble','wrong_subject','identical')
          for order in (0,1) for repeat in range(4)]
    report=dict(**summarize(rows),protocol=protocol,prompt_hash=fingerprint,rows=rows,comparisons=len(rows))
    precision=dict(protocol=protocol,prompt_hash=fingerprint,winner_agreement=1,resolved_pair_fraction=.8)
    assert review_startup([report],precision,protocol)['passed']
    for changed in ({**report,'passed':False},{**report,'prompt_hash':'old'}):
        with pytest.raises(JudgeAuditError):review_startup([changed],precision,protocol)
    with pytest.raises(JudgeAuditError,match='aggregation'):
        review_startup([report],precision,protocol,aggregation_repeats=8)
    for changed in ({**precision,'resolved_pair_fraction':.4},{**precision,'winner_agreement':.5},
                    {**precision,'prompt_hash':'old'}):
        with pytest.raises(JudgeAuditError):review_startup([report],changed,protocol)
    assert startup_approval_current(dict(startup_verified=True,startup_prompt_hash=fingerprint),protocol)
    assert not startup_approval_current(dict(startup_verified=True,startup_prompt_hash='old'),protocol)


def test_low_temperature_judge_sends_declared_setting_and_keeps_grade_probabilities(monkeypatch):
    from .verifier import protocol_spec
    from llm_verifier import fine_grained_reward as fgr
    import math
    def create(**kwargs):
        assert kwargs['temperature']==.3 and kwargs['top_logprobs']==20 and kwargs['logprobs']
        assert kwargs['max_tokens']==8192 and kwargs['model']==FREE_MODEL
        assert len(kwargs['messages'][0]['content'])==2
        p=SimpleNamespace(token=' A',logprob=math.log(.7),top_logprobs=[
            SimpleNamespace(token=' A',logprob=math.log(.7)),SimpleNamespace(token=' T',logprob=math.log(.3))])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='<score> A </score>'),
            logprobs=SimpleNamespace(content=[p]))])
    verifier=object.__new__(Verifier);verifier.spec=protocol_spec('ink-pointwise-lowtemp-v1')
    verifier.client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    monkeypatch.setattr(fgr.USAGE,'record',lambda response:None)
    monkeypatch.setattr(fgr,'deepseek_reasoning_params',lambda:({'reasoning_effort':'low'},8192))
    _,tokens,probabilities=verifier.request('one image',[b'png'])
    assert tokens==[' A'] and probabilities[0][1][0]==' T'


def test_production_audit_measures_independent_eight_grade_means(tmp_path):
    from .judge_audit import audit
    spec=dict(id='anchor',prompt='one book',image='good.png',blank='bad.png',
              scribble='bad.png',wrong_subject='bad.png')
    (tmp_path/'controls.json').write_text(json.dumps([spec]))
    (tmp_path/'good.png').write_bytes(b'good');(tmp_path/'bad.png').write_bytes(b'bad')
    class Judge:
        protocol='ink-pointwise-lowtemp-v1';criteria={'Subject fidelity':'Check the subject.'}
        semaphore=asyncio.Semaphore(8)
        def compare(self,request,a,b,criterion):return [0.9 if p==b'good' else .1 for p in (a,b)]
    result=asyncio.run(audit(Judge(),tmp_path,tmp_path/'result.json',aggregation_repeats=8))
    assert result['passed'] and result['aggregation_repeats']==8
    assert result['comparisons']==16 and len(result['raw_rows'])==128 and result['api_calls']==256
    assert result['identical_gap']==0
