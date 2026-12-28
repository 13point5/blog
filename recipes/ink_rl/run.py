"""Run with: python -m recipes.ink_rl.run --help"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import hashlib
import html
import json
import math
import os
import random
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx
import tinker
from tinker.auth import raise_if_tinker_not_accessible
from tinker_cookbook.renderers import get_renderer, get_text_content
from tinker_cookbook.tokenizer_utils import get_tokenizer

from . import art, prompts
from .verifier import FREE_MODEL, Verifier, protocol_hash, protocol_spec, PROTOCOLS

PRICING_URL = "https://tinker-docs.thinkingmachines.ai/tinker/models.json"


def write_json(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n")
    temporary.replace(path)


def enforce_free_price(models):
    row = next((m for m in models if m["tinker_id"] == FREE_MODEL), None)
    if row is None or any(float(row[k].replace("$", "")) != 0
                          for k in ("prefill", "cached_prefill", "sample", "train")):
        raise RuntimeError("Free model pricing changed or is unavailable; refusing paid fallback")
    return row


def enforce_free_storage(storage):
    if storage.effective_rate_usd_per_gigabyte_month != 0:
        raise RuntimeError("Free checkpoint storage is not confirmed. Check the console storage plan")
    count = sum(item.checkpoint_count for item in storage.data)
    size = sum(item.size_gigabytes for item in storage.data)
    if count >= 85 or size >= 80:
        raise RuntimeError("Insufficient free checkpoint headroom; inspect your existing storage")
    return dict(checkpoints=count, gigabytes=size, rate=0)


def preflight():
    # This SDK helper makes one billing-gated request and raises on 402 rather
    # than entering the SDK's otherwise hour-long billing pause/retry loop.
    raise_if_tinker_not_accessible()
    response = httpx.get(PRICING_URL, timeout=30, follow_redirects=True)
    response.raise_for_status()
    pricing = enforce_free_price(response.json())
    rest = tinker.RestClient()
    caps = rest.get_server_capabilities().result()
    if FREE_MODEL not in {m.model_name for m in caps.supported_models}:
        raise RuntimeError("Free model not available to this account; refusing paid fallback")
    storage = enforce_free_storage(tinker.AdminClient().get_current_checkpoint_storage_usage().result())
    return dict(model=FREE_MODEL, pricing=pricing, storage=storage,
                checked_at=datetime.now(timezone.utc).isoformat())


def make_datum(prompt_tokens, sequence, advantage):
    """Shift targets once; prompt positions have zero advantage and no gradient."""
    generated, logprobs = sequence.tokens, sequence.logprobs
    if not prompt_tokens or not generated or logprobs is None or len(generated) != len(logprobs):
        raise ValueError("missing tokens or rollout log probabilities")
    if not math.isfinite(advantage) or not all(math.isfinite(x) for x in logprobs):
        raise ValueError("non-finite RL inputs")
    combined = list(prompt_tokens) + list(generated)
    padding = len(prompt_tokens) - 1
    return tinker.Datum(
        model_input=tinker.ModelInput.from_ints(combined[:-1]),
        loss_fn_inputs={
            "target_tokens": tinker.TensorData(data=combined[1:], dtype="int64"),
            "logprobs": tinker.TensorData(data=[0.0] * padding + list(logprobs), dtype="float32"),
            "advantages": tinker.TensorData(data=[0.0] * padding + [advantage] * len(generated),
                                            dtype="float32"),
        },
    )


def centered_advantages(rewards):
    mean = sum(rewards) / len(rewards)
    # Same group-centering used by the upstream Cookbook; no reward scale tuning
    # based on held-out results. Constant groups produce no learning signal.
    return [reward - mean for reward in rewards]


def reliable_advantages(rounds):
    """Conservative two-SE heuristic; unresolved pairwise differences contribute no gradient."""
    if len(rounds)<2:
        raise ValueError('uncertainty gate needs independent repeated judging')
    n=len(rounds[0]);advantages=[0.0]*n;resolved=0;pairs=0
    for i in range(n):
        for j in range(i+1,n):
            differences=[row[i]-row[j] for row in rounds]
            margin=statistics.mean(differences)
            noise=2*statistics.stdev(differences)/math.sqrt(len(differences))
            weight=math.copysign(max(0,abs(margin)-noise-.005),margin)
            advantages[i]+=weight/n;advantages[j]-=weight/n
            resolved+=abs(weight)>0;pairs+=1
    return advantages, resolved/max(1,pairs)


async def distribution_metrics(reference, prompt, sequences):
    """Sampled token entropy and nonnegative k3 KL(policy || frozen base), in nats."""
    entropy, kl = [], []

    async def one(sequence):
        completion = list(sequence.tokens)
        full = tinker.ModelInput.from_ints(prompt.to_ints() + completion)
        base = await reference.compute_logprobs(full, prompt_logprobs_last_n=len(completion))
        base = base[-len(completion):]
        policy = sequence.logprobs
        if policy is None or len(policy) != len(base) or any(p is None for p in base):
            raise ValueError("incomplete reference probabilities")
        return list(policy), list(base)

    try:
        for policy, base in await asyncio.gather(*(one(sequence) for sequence in sequences)):
            for p, b in zip(policy, base):
                if not math.isfinite(p) or not math.isfinite(b):
                    raise ValueError("non-finite probabilities")
                entropy.append(-p)
                delta = b - p
                kl.append(math.expm1(delta) - delta)
        return dict(entropy_estimate=sum(entropy) / len(entropy),
                    kl_base_k3=sum(kl) / len(kl), diagnostic_tokens=len(entropy))
    except Exception as exc:
        # Diagnostics must never fabricate zeros or change the training reward.
        return dict(entropy_estimate=None, kl_base_k3=None,
                    diagnostics_error=type(exc).__name__)


def gallery(root: Path):
    rows = []
    for record_path in sorted(root.glob("**/record.json")):
        record = json.loads(record_path.read_text())
        stem = record_path.parent
        title = html.escape(record.get("prompt", "Existing repository reference"))
        details = html.escape(json.dumps({k: record[k] for k in
            ("source", "valid", "reward", "error") if k in record}, ensure_ascii=False))
        image_path = stem / "art.svg"
        if image_path.exists():
            image = f'<img src="{html.escape(str(image_path.relative_to(root)))}" alt="{title}">'
        else:
            image = '<p class="failed">Invalid drawing</p>'
        rows.append(f'<article>{image}<h2>{title}</h2><p>{details}</p></article>')
    (root / "gallery.html").write_text('''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Ink art experiments</title>
<style>body{background:#f9f5eb;color:#211f1c;max-width:1100px;margin:3rem auto;padding:0 1rem;
font:17px/1.5 Georgia,serif}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:2rem}
article{border-top:1px solid #c9c2b5;padding-top:1rem}img{width:100%;height:220px;object-fit:contain}
h2{font-size:18px}p{overflow-wrap:anywhere;font:13px/1.5 system-ui}.failed{height:220px}</style>
<h1>Paper &amp; ink · experiments</h1><p>Inspect the source label on each drawing.
Repository references are existing artwork, not outputs of a trained model. Scores use a frozen
model from the same family and are not independent human judgments.</p><main>'''
        + "".join(rows) + "</main></html>")


async def sample(sampler, renderer, item, count, max_tokens, seed, root, source, indices=None):
    indices = list(range(count)) if indices is None else list(indices)
    prompt = renderer.build_generation_prompt([
        {"role": "system", "content": prompts.system_prompt(item["kind"])},
        {"role": "user", "content": item["prompt"]}], effort=0.7)
    print(f"Sampling {len(indices)} {source} drawings: {item['id']}", flush=True)
    # The native API can reuse a request's explicit seed for all its samples.
    # Separate seeded requests make the group diverse and reproducible.
    results = await asyncio.gather(*(sampler.sample(prompt=prompt, num_samples=1,
        sampling_params=tinker.SamplingParams(max_tokens=max_tokens, seed=seed * 100 + i,
                                              temperature=1, stop=renderer.get_stop_sequences()))
        for i in indices))
    sequences = [result.sequences[0] for result in results]
    drawings, records = [], []
    for i, sequence in zip(indices, sequences):
        folder = root / item["id"] / f"{source}-{i:02d}"
        record = dict(prompt=item["prompt"], source=source, valid=False)
        drawing = None
        try:
            if sequence.stop_reason == "length":
                raise ValueError("truncated response")
            message, termination = renderer.parse_response(sequence.tokens)
            if not termination.is_stop_sequence:
                raise ValueError("incomplete response")
            # Keep only final drawing data, never model reasoning traces.
            final_art = get_text_content(message)
            if item['kind'] in ('illustration','diagram'):
                # Final artwork only, never analysis; retain failed drawings for diagnosis.
                folder.mkdir(parents=True,exist_ok=True)
                (folder/'candidate.txt').write_text(final_art)
            drawing = art.render(final_art, item["kind"])
            art.save(drawing, folder / "art")
            record.update(valid=True, ink_fraction=drawing.ink_fraction)
        except (ValueError, TypeError, KeyError, IndexError) as exc:
            record["error"] = str(exc)
        write_json(folder / "record.json", record)
        drawings.append(drawing)
        records.append((folder, record))
    print(f"Rendered {sum(d is not None for d in drawings)}/{len(drawings)} valid drawings", flush=True)
    return prompt, sequences, drawings, records


async def rewards_for(verifier, request, drawings):
    valid = [i for i, drawing in enumerate(drawings) if drawing is not None]
    rewards, verdicts = [0.0] * len(drawings), []
    unique = {}
    for index in valid:
        digest = hashlib.sha256(drawings[index].png).hexdigest()
        unique.setdefault(digest, []).append(index)
    groups = list(unique.values())
    if len(groups) >= 2 or (groups and getattr(verifier,'spec',{}).get('mode')=='pointwise'):
        print(f"Scoring {len(groups)} distinct drawings on three criteria", flush=True)
        scores, verdicts = await verifier.score(request, [drawings[g[0]].png for g in groups])
        for indices, score in zip(groups, scores):
            for index in indices:
                rewards[index] = 0.1 + 0.9 * score
    elif valid:
        # One valid output earns only the schema/render gate, no invented visual score.
        for index in valid:
            rewards[index] = 0.1
    rounds=[]
    for repeat in sorted({v.get('repeat',0) for v in verdicts}):
        totals=[0.0]*len(groups);counts=[0]*len(groups)
        for row in verdicts:
            if row.get('repeat',0)!=repeat:continue
            indices=[row['a']] if row['b'] is None else [row['a'],row['b']]
            for index,score in zip(indices,row['scores']):
                totals[index]+=score;counts[index]+=1
        values=[0.0]*len(drawings)
        for group,(total,count) in enumerate(zip(totals,counts)):
            for index in groups[group]:values[index]=.1+.9*total/count
        rounds.append(values)
    if not rounds:
        rounds=[list(rewards) for _ in range(getattr(verifier,'repeats',1))]
    return rewards, dict(valid_indices=valid, unique_groups=groups, comparisons=verdicts,round_rewards=rounds)


async def checkpoint(client, root, step, config, updates):
    # Long runs must recheck headroom, not rely on the initial zero-rate check.
    storage = await tinker.AdminClient().get_current_checkpoint_storage_usage()
    enforce_free_storage(storage)
    name = f"ink-{step:06d}"
    ttl = 604800 if config.get("dataset","pilot") == "pilot" else 1209600
    # Seven-day TTL on pilot checkpoints; download/promote a selected adapter later.
    state = await client.save_state(name, ttl_seconds=ttl)
    sampler = await client.save_weights_for_sampler(name, ttl_seconds=ttl)
    manifest = dict(step=step, optimizer_steps=updates, model=FREE_MODEL, state_path=state.path,
                    sampler_path=sampler.path, ttl_seconds=ttl, config=config,
                    saved_at=datetime.now(timezone.utc).isoformat())
    write_json(root / "checkpoint.json", manifest)
    with (root / "checkpoints.jsonl").open("a") as stream:
        stream.write(json.dumps(manifest) + "\n")
    ledger_path = root / "retained-checkpoints.json"
    ledger = json.loads(ledger_path.read_text()) if ledger_path.exists() else []
    ledger.append({k:manifest[k] for k in ("step","state_path","sampler_path")})
    write_json(ledger_path, ledger)
    keep = config.get("keep_checkpoints", 0)
    if keep and len(ledger) > keep:
        best_path = root / "best-checkpoint.json"
        best = json.loads(best_path.read_text()).get("sampler_path") if best_path.exists() else None
        retained = {v["sampler_path"] for v in ledger[-keep:]} | {best}
        for entry in list(ledger):
            if entry["sampler_path"] in retained:
                continue
            for field in ("state_path", "sampler_path"):
                try:
                    await tinker.RestClient().delete_checkpoint_from_tinker_path(entry[field])
                except Exception as exc:
                    if getattr(exc,"status_code",None) != 404:
                        raise
            ledger.remove(entry)
            write_json(ledger_path, ledger)
    print(f"Saved step {step}: {sampler.path}", flush=True)


async def train(args, access):
    if getattr(args,'dataset','pilot') in {'v5','v5-art'}:
        from .supervise import review_art_calibration
        path=getattr(args,'calibration_report',None)
        review_art_calibration(json.loads(Path(path).read_text()) if path else None,args.judge_protocol)
    if getattr(args,'dataset','pilot') in {'v4','v5','v5-art'}:
        if args.judge_protocol not in {'openverify-broad-v4','openverify-sketch-v5'} or not args.judge_fixtures:
            raise ValueError('v4 requires its full-size judge protocol and full-size control fixtures')
        provenance=json.loads((Path(args.judge_fixtures)/'provenance.json').read_text())
        if provenance.get('dataset')!=('v5-art' if args.dataset=='v5-art' else 'v4') or not provenance.get('known_controls'):
            raise ValueError('v4 requires numerical, connection and layout controls')
    if getattr(args, "evaluate_checkpoints", False):
        if not args.baseline_dir:
            raise ValueError("--evaluate-checkpoints requires a completed --baseline-dir")
        if json.loads((Path(args.baseline_dir) / "baseline.json").read_text()) != evaluation_config(args):
            raise ValueError("baseline cache settings or held-out prompts do not match")
    root = Path(args.out)
    root.mkdir(parents=True, exist_ok=True)
    if (root / "config.json").exists():
        raise ValueError("choose a new output directory; --resume reads a previous checkpoint manifest")
    dataset_version = getattr(args, "dataset", "pilot")
    config = dict(model=FREE_MODEL, dataset=dataset_version, steps=args.steps, group_size=args.group_size,
                  learning_rate=4e-5, rank=32, seed=args.seed, max_tokens=args.max_tokens,
                  effort=0.7, loss="importance_sampling", verifier_repeats=(1 if protocol_spec(getattr(args,'judge_protocol','v1'))['mode']=='pointwise' else 2)*getattr(args,'verifier_repeats',1), criteria=3,
                  uncertainty_gate=getattr(args,'uncertainty_gate',False),
                  judge_protocol=getattr(args,'judge_protocol','v1'),
                  judge_prompt_hash=protocol_hash(getattr(args,'judge_protocol','v1')),
                  checkpoint_every=getattr(args, "checkpoint_every", 4),
                  prompts_per_step=getattr(args,"prompts_per_step",1),
                  concurrency=args.concurrency,group_concurrency=getattr(args,'group_concurrency',2),
                  keep_checkpoints=getattr(args,"keep_checkpoints",0))
    if dataset_version in {'v5','v5-art'}:config['calibration_report']=str(Path(args.calibration_report).resolve())
    if dataset_version in {'v4','v5','v5-art'}:
        config['generation_prompt_hash']=generation_prompt_hash()
    write_json(root / "config.json", config)
    write_json(root / "preflight.json", access)
    write_json(root / "prompts.json", {split: prompts.dataset(split, dataset_version) for split in ("train", "heldout")})
    if getattr(args,"judge_fixtures",None):
        from .judge_audit import audit, JudgeAuditError, summarize
        write_json(root/"status.json",dict(status="checking judge",step=0))
        initial = Path(args.initial_audit) if args.initial_audit else None
        if initial:
            while not initial.exists():
                await asyncio.sleep(5)
            result=json.loads(initial.read_text())
            if result.get('protocol','v1')!=config['judge_protocol']:
                raise ValueError('initial audit judge protocol differs')
            if config['judge_protocol']!='v1' and result.get('prompt_hash')!=config['judge_prompt_hash']:
                raise ValueError('initial audit judge prompt hash differs')
            if protocol_spec(config['judge_protocol'])['mode']=='pointwise' and result.get('aggregation_repeats',1)!=args.verifier_repeats:
                raise ValueError('initial audit reward aggregation differs')
            if dataset_version in {'v5','v5-art'}:
                from .supervise import review_initial_audit
                review_initial_audit(result,config['judge_protocol'])
                if (dataset_version=='v5-art')!=(result.get('scope')=='illustration'):
                    raise JudgeAuditError('Judge audit scope does not match training scope')
            write_json(root/"judge-000000.json",result)
            if not result.get('passed') or not summarize(result["rows"])["passed"]:
                write_json(root/"status.json",dict(status="judge check failed",step=0))
                raise JudgeAuditError("Initial judge controls failed; no optimizer update was applied")
        else:
            judge=Verifier(args.concurrency,protocol=config['judge_protocol'])
            try:await audit(judge,args.judge_fixtures,root/"judge-000000.json",
                aggregation_repeats=args.verifier_repeats if judge.spec['mode']=='pointwise' else 1)
            finally:judge.close()
    write_json(root/'status.json',dict(status='starting training',step=0))
    service = tinker.ServiceClient(display_name="paper-and-ink-rl")
    start = 0
    updates = 0
    if args.resume:
        previous = json.loads(Path(args.resume).read_text())
        await verify_checkpoint(previous["state_path"])
        if previous["config"].get("dataset", "pilot") != dataset_version:
            raise ValueError("resume configuration differs: dataset")
        if dataset_version in {'v4','v5','v5-art'} and previous['config'].get('generation_prompt_hash')!=generation_prompt_hash():
            raise ValueError('resume configuration differs: generation prompt')
        for key in ("model", "group_size", "learning_rate", "rank", "seed", "max_tokens", "effort"):
            if config[key] != previous["config"][key]:
                raise ValueError(f"resume configuration differs: {key}")
        for key, default in (("prompts_per_step",1),("uncertainty_gate",False),("verifier_repeats",2)):
            if previous["config"].get(key,default) != config[key]:
                raise ValueError(f"resume configuration differs: {key}")
        if (previous['config'].get('judge_protocol','v1')!=config['judge_protocol']
                or previous['config'].get('judge_prompt_hash',protocol_hash('v1'))!=config['judge_prompt_hash']):
            raise ValueError('resume configuration differs: judge prompt')
        for name in ("retained-checkpoints.json","best-checkpoint.json"):
            source=Path(args.resume).parent/name
            if source.exists():write_json(root/name,json.loads(source.read_text()))
        start = previous["step"]
        updates = previous["optimizer_steps"]
        if args.steps <= start:
            raise ValueError("--steps is the total target and must exceed the saved step")
        client = await service.create_training_client_from_state_with_optimizer(
            previous["state_path"], base_model=FREE_MODEL)
    else:
        print("Creating the free-tier LoRA training client", flush=True)
        client = await service.create_lora_training_client(FREE_MODEL, rank=32, seed=args.seed)
    renderer = get_renderer("tml_v0", get_tokenizer(FREE_MODEL))
    verifier = Verifier(concurrency=args.concurrency,repeats=getattr(args,'verifier_repeats',1),protocol=config['judge_protocol'])
    reference = await service.create_sampling_client(base_model=FREE_MODEL)
    pool = prompts.dataset("train", dataset_version)
    step = start
    session_status = "errored"
    try:
        for step in range(start + 1, args.steps + 1):
            started = time.monotonic()
            requests_before=getattr(verifier,'request_count',0);rejections_before=getattr(verifier,'rejected_grades',0)
            write_json(root/"status.json",dict(status="running",step=step-1,attempted_step=step))
            sampler = await client.save_weights_and_get_sampling_client()
            group_slots=asyncio.Semaphore(getattr(args,"group_concurrency",2))
            async def one_group(group):
                async with group_slots:
                    position=(step-1)*config["prompts_per_step"]+group
                    order=list(pool)
                    random.Random(args.seed+position//len(pool)).shuffle(order)
                    item=order[position%len(pool)]
                    begin=time.monotonic()
                    prompt,sequences,drawings,records=await sample(
                        sampler,renderer,item,args.group_size,args.max_tokens,args.seed+position+1,
                        root/f"step-{step:04d}","policy")
                    sampled=time.monotonic()
                    diagnostics_task=asyncio.create_task(distribution_metrics(reference,prompt,sequences))
                    rewards,verdicts=await rewards_for(verifier,item["prompt"],drawings)
                    diagnostics=await diagnostics_task
                    for (folder,record),reward in zip(records,rewards):
                        record["reward"]=reward
                        write_json(folder/"record.json",record)
                    write_json(root/f"step-{step:04d}"/item["id"]/"verdicts.json",verdicts)
                    return dict(item=item,prompt=prompt,sequences=sequences,drawings=drawings,
                        rewards=rewards,verdicts=verdicts,diagnostics=diagnostics,
                        sampling_seconds=sampled-begin,grading_seconds=time.monotonic()-sampled)
            groups=await asyncio.gather(*(one_group(i) for i in range(config["prompts_per_step"])))
            rewards=[r for g in groups for r in g["rewards"]]
            sequences=[v for g in groups for v in g["sequences"]]
            comparisons=[c for g in groups for c in g["verdicts"]["comparisons"]]
            paired=[c for c in comparisons if c['b'] is not None]
            order_bias=statistics.mean(c["scores"][0]-c["scores"][1] for c in paired) if paired else None
            grade_requests=getattr(verifier,'request_count',0)-requests_before
            rejected_grades=getattr(verifier,'rejected_grades',0)-rejections_before
            if grade_requests and rejected_grades/grade_requests>.01:
                from .judge_audit import JudgeAuditError
                write_json(root/'judge-halt.json',dict(step=step,reason='unreliable grade format',
                    rejected_grades=rejected_grades,grade_requests=grade_requests))
                raise JudgeAuditError('More than 1% of grade requests failed the probability-format contract')
            spreads=[statistics.pstdev([r for r,d in zip(g["rewards"],g["drawings"]) if d is not None])
                     for g in groups if sum(d is not None for d in g["drawings"])>=2]
            if getattr(args,"judge_fixtures",None) and order_bias is not None and abs(order_bias)>.15:
                from .judge_audit import JudgeAuditError
                write_json(root/"judge-halt.json",dict(step=step,reason="batch position bias",position_bias=order_bias))
                raise JudgeAuditError("Large first/second image bias in the training batch")
            # Center each prompt independently. Different briefs must not compete.
            data=[];updated=False;resolved=[]
            for g in groups:
                if getattr(args,'uncertainty_gate',False):
                    advantages,fraction=reliable_advantages(g['verdicts']['round_rewards'])
                    resolved.append(fraction)
                else:advantages=centered_advantages(g["rewards"])
                updated |= any(abs(v)>1e-8 for v in advantages)
                data.extend(make_datum(g["prompt"].to_ints(),seq,adv)
                            for seq,adv in zip(g["sequences"],advantages))
            if updated:
                print(f"Applying optimizer update at step {step}",flush=True)
                forward=client.forward_backward(data,loss_fn="importance_sampling")
                optimizer=client.optim_step(tinker.AdamParams(learning_rate=4e-5))
                await forward; await optimizer
                updates+=1
            measured=[g["diagnostics"] for g in groups if g["diagnostics"].get("diagnostic_tokens",0)>0]
            ntokens=sum(v["diagnostic_tokens"] for v in measured)
            diagnostics={k:sum(v[k]*v["diagnostic_tokens"] for v in measured)/ntokens if ntokens else None
                         for k in ("entropy_estimate","kl_base_k3")}
            metric=dict(step=step,prompt_id=groups[0]["item"]["id"],
                prompt_ids=[g["item"]["id"] for g in groups],rewards=rewards,updated=updated,
                valid=sum(d is not None for g in groups for d in g["drawings"]),total=len(sequences),
                mean_tokens=statistics.mean(len(v.tokens) for v in sequences),
                sampling_seconds=statistics.mean(g["sampling_seconds"] for g in groups),
                grading_seconds=statistics.mean(g["grading_seconds"] for g in groups),
                step_seconds=time.monotonic()-started,diagnostic_tokens=ntokens,
                judge_order_bias=order_bias,judge_spread=statistics.mean(spreads) if spreads else None,
                resolved_pair_fraction=statistics.mean(resolved) if resolved else None,
                top_tie_rate=statistics.mean(sum(abs(v-max(g['rewards']))<1e-8 for v in g['rewards'])>1 for g in groups),
                near_top_tie_rate=statistics.mean(sorted(g['rewards'],reverse=True)[0]-sorted(g['rewards'],reverse=True)[1]<.02 for g in groups),
                score_saturation=statistics.mean(score>=.98 for c in comparisons for score in c['scores']) if comparisons else None,
                grade_mass_min=min(m for c in comparisons for m in (c.get('grade_mass') or [1])) if comparisons else None,
                grade_requests=grade_requests,rejected_grade_attempts=rejected_grades,
                judge_comparisons=len(comparisons),**diagnostics)
            with (root / "metrics.jsonl").open("a") as stream:
                stream.write(json.dumps(metric) + "\n")
            gallery(root)
            print(json.dumps(metric), flush=True)
            if step == 1 or step % config["checkpoint_every"] == 0 or step == args.steps:
                await checkpoint(client, root, step, config, updates)
                if getattr(args,"judge_fixtures",None):
                    from .judge_audit import audit
                    await audit(verifier,args.judge_fixtures,root/f"judge-{step:06d}.json",
                        aggregation_repeats=args.verifier_repeats if verifier.spec['mode']=='pointwise' else 1)
                if getattr(args, "evaluate_checkpoints", False):
                    eval_args = argparse.Namespace(**{**vars(args),
                        "checkpoint": str(root / "checkpoint.json"),
                        "out": str(root.parent / f"{root.name}-eval-{step:06d}"),
                        "eval_limit": None if step == args.steps else (args.eval_limit or 4)})
                    await evaluate(eval_args)
                    evaluation=json.loads((Path(eval_args.out)/"evaluation.json").read_text())
                    probe=evaluation["results"][:(args.eval_limit or 4)]
                    gap=statistics.mean((sum(r["trained_rewards"])-sum(r["base_rewards"]))/2 for r in probe)
                    bestfile=root/"best-checkpoint.json"
                    old=json.loads(bestfile.read_text()) if bestfile.exists() else {}
                    if gap>old.get("probe_gap",float("-inf")):
                        best=json.loads((root/"checkpoint.json").read_text())
                        write_json(bestfile,{**best,"probe_gap":gap})
        write_json(root / "status.json", dict(status="complete" if updates else "no_learning_signal",
                                              step=step, optimizer_steps=updates))
        session_status = "success"
    except BaseException:
        # Previously saved state remains resumable. Do not label a failed run complete.
        write_json(root / "status.json", dict(status="judge check failed" if sys.exc_info()[0].__name__=="JudgeAuditError" else "interrupted", attempted_step=step,
                                              checkpoint_manifest="checkpoint.json"))
        raise
    finally:
        verifier.close()
        gallery(root)
        with contextlib.suppress(Exception):
            await service.close(session_status)


async def verify_checkpoint(path):
    info = await tinker.RestClient().get_weights_info_by_tinker_path(path)
    if info.base_model != FREE_MODEL:
        raise ValueError("Checkpoint does not explicitly belong to the free model ID; refusing to sample")


async def independent_evaluation_rewards(verifier, request, drawings, cache):
    """A frozen pointwise judge gives base images the same scores at every checkpoint."""
    identity=dict(prompt=request,judge_prompt_hash=protocol_hash(verifier.protocol),
                  image_hashes=[hashlib.sha256(d.png).hexdigest() if d else None for d in drawings[:2]])
    if cache and cache.exists():
        saved=json.loads(cache.read_text())
        if saved['identity']!=identity:raise ValueError('pointwise base-score cache input changed')
        base_rewards,base_verdicts=saved['rewards'],saved['verdicts']
    else:
        base_rewards,base_verdicts=await rewards_for(verifier,request,drawings[:2])
        if cache:write_json(cache,dict(identity=identity,rewards=base_rewards,verdicts=base_verdicts))
    trained_rewards,trained_verdicts=await rewards_for(verifier,request,drawings[2:])
    return base_rewards+trained_rewards,dict(mode='pointwise',base=base_verdicts,trained=trained_verdicts)


def generation_prompt_hash():
    return hashlib.sha256(json.dumps({kind:prompts.system_prompt(kind) for kind in ('diagram','illustration')},sort_keys=True).encode()).hexdigest()


def evaluation_items(version):
    rows=prompts.dataset('heldout',version)
    if version not in {'v4','v5','v5-art'}:return rows
    # Freeze a diverse prefix for the repeated progress evaluation.
    domains=['training_curves','hogwarts','statecharts','cafes','databases','animals','geometry','desk_setups',
             'flowcharts','books','system_architecture','flowers','chip_design','landscapes','mathematics','scientific_objects']
    by_domain={domain:[r for r in rows if r['domain']==domain] for domain in domains}
    return [by_domain[domain][i] for i in range(4) for domain in domains if i<len(by_domain[domain])]


def evaluation_config(args):
    version=getattr(args,'dataset','pilot')
    result=dict(model=FREE_MODEL,max_tokens=args.max_tokens,seed=args.seed,
                effort=.7,temperature=1,samples=2,prompts=evaluation_items(version))
    if version in {'v4','v5','v5-art'}:result['generation_prompt_hash']=generation_prompt_hash()
    if version=='v5-art':result['sampling_seeds']={r['id']:args.seed+i for i,r in enumerate(evaluation_items('v5')) if r['kind']=='illustration'}
    return result


def evaluation_repeats(config):
    mode=protocol_spec(config.get('judge_protocol','v1'))['mode']
    if config.get('dataset') in {'v4','v5','v5-art'}:return max(1,int(config.get('verifier_repeats',4))//(2 if mode=='pairwise' else 1))
    return 8 if mode=='pointwise' else 1


def baseline_record_complete(root, item, index):
    folder=Path(root)/item["id"]/f"base-{index:02d}"
    try:
        record=json.loads((folder/"record.json").read_text())
    except (OSError,ValueError):
        return False
    if record.get("prompt")!=item["prompt"] or record.get("source")!="base":
        return False
    if record.get("valid") is False and record.get("error"):
        return True  # A completed failure stays in the evaluation; never cherry-pick a replacement.
    return record.get("valid") is True and all((folder/f"art.{suffix}").exists() for suffix in ("json","svg","png"))


async def baseline(args):
    root = Path(args.out)
    if root.exists() and any(root.iterdir()):
        if not getattr(args,"resume_baseline",False):
            raise ValueError("choose a fresh baseline directory or --resume-baseline")
        if json.loads((root/"baseline.json").read_text())!=evaluation_config(args):
            raise ValueError("baseline resume settings do not match")
    root.mkdir(parents=True, exist_ok=True)
    write_json(root/"baseline.json",evaluation_config(args))
    service = tinker.ServiceClient(display_name="ink-heldout-base-cache")
    status = "errored"
    try:
        sampler = await service.create_sampling_client(base_model=FREE_MODEL)
        renderer = get_renderer("tml_v0", get_tokenizer(FREE_MODEL))
        items=evaluation_config(args)['prompts'];finished=set()
        slots=asyncio.Semaphore(getattr(args,'group_concurrency',2) if getattr(args,'dataset','pilot') in {'v4','v5','v5-art'} else 1)
        async def one(index,item):
            async with slots:
                missing=[i for i in range(2) if not baseline_record_complete(root,item,i)]
                if missing:
                    await sample(sampler,renderer,item,2,args.max_tokens,evaluation_config(args).get('sampling_seeds',{}).get(item['id'],args.seed+index),root,'base',indices=missing)
                finished.add(index)
                write_json(root/'status.json',dict(status='running',prompts_complete=len(finished)))
        await asyncio.gather(*(one(index,item) for index,item in enumerate(items)))
        gallery(root)
        write_json(root / "baseline.json", evaluation_config(args))
        write_json(root / "status.json",dict(status="complete",prompts_complete=len(evaluation_config(args)["prompts"])))
        status = "success"
    finally:
        with contextlib.suppress(Exception):
            await service.close(status)


def cached_baseline(source: Path, root: Path, item):
    drawings, records = [], []
    for index in range(2):
        relative = Path(item["id"]) / f"base-{index:02d}"
        record = json.loads((source / relative / "record.json").read_text())
        drawing = None
        if record["valid"]:
            drawing = art.render((source / relative / "art.json").read_text(), item["kind"])
            art.save(drawing, root / relative / "art")
        write_json(root / relative / "record.json", record)
        drawings.append(drawing)
        records.append((root / relative, record))
    return drawings, records


async def evaluate(args):
    if not args.checkpoint:
        raise ValueError("--checkpoint must be a saved checkpoint.json manifest")
    manifest = json.loads(Path(args.checkpoint).read_text())
    await verify_checkpoint(manifest["sampler_path"])
    root = Path(args.out)
    root.mkdir(parents=True, exist_ok=True)
    existing=json.loads((root/"evaluation.json").read_text()) if (root/"evaluation.json").exists() else None
    if existing and not getattr(args,"resume_evaluation",False):
        raise ValueError("choose a fresh evaluation output directory")
    items = evaluation_config(args)["prompts"]
    if args.eval_limit:
        items = items[:args.eval_limit]
    summary=existing.get("results",[]) if existing else []
    if existing:
        if (existing["checkpoint"]["sampler_path"]!=manifest["sampler_path"]
                or existing["expected_prompts"]!=len(items)
                or [r["id"] for r in summary]!=[i["id"] for i in items[:len(summary)]]):
            raise ValueError("evaluation resume configuration differs")
        if existing.get("complete"):
            return
    service = tinker.ServiceClient(display_name="ink-heldout-comparison")
    if args.baseline_dir:
        cached_config = json.loads((Path(args.baseline_dir) / "baseline.json").read_text())
        if cached_config != evaluation_config(args):
            raise ValueError("baseline cache settings or held-out prompts do not match")
    samplers = {}
    if not args.baseline_dir:
        samplers["base"] = await service.create_sampling_client(base_model=FREE_MODEL)
    samplers["trained"] = await service.create_sampling_client(model_path=manifest["sampler_path"])
    renderer = get_renderer("tml_v0", get_tokenizer(FREE_MODEL))
    judge_protocol=manifest['config'].get('judge_protocol','v1')
    verifier = Verifier(args.concurrency,repeats=evaluation_repeats(manifest['config']),
                        protocol=judge_protocol)
    reference = await service.create_sampling_client(base_model=FREE_MODEL)
    session_status = "errored"
    try:
        completed={index:row for index,row in enumerate(summary)}
        slots=asyncio.Semaphore(getattr(args,'group_concurrency',2) if getattr(args,'dataset','pilot') in {'v4','v5','v5-art'} else 1)
        async def one(index,item):
            if index in completed:return
            async with slots:
                drawings, records = [], []
                diagnostics = {}
                if args.baseline_dir:
                    if getattr(args,"wait_for_baseline",False):
                        while not all((Path(args.baseline_dir)/item["id"]/f"base-{i:02d}"/"record.json").exists() for i in range(2)):
                            await asyncio.sleep(10)
                    drawings, records = cached_baseline(Path(args.baseline_dir), root, item)
                for label, sampler in samplers.items():
                    prompt, sequences, ds, rs = await sample(sampler, renderer, item, 2, args.max_tokens,
                                               evaluation_config(args).get('sampling_seeds',{}).get(item['id'],args.seed+index), root, label)
                    if label == "trained":
                        diagnostics = await distribution_metrics(reference, prompt, sequences)
                    drawings.extend(ds)
                    records.extend(rs)
                if verifier.spec['mode']=='pointwise':
                    cache=(Path(args.baseline_dir)/'scores'/protocol_hash(judge_protocol)/(item['id']+'.json')) if args.baseline_dir else None
                    rewards,verdicts=await independent_evaluation_rewards(verifier,item['prompt'],drawings,cache)
                else:
                    rewards, verdicts = await rewards_for(verifier, item["prompt"], drawings)
                for (folder, record), reward in zip(records, rewards):
                    record["reward"] = reward
                    write_json(folder / "record.json", record)
                write_json(root / item["id"] / "verdicts.json", verdicts)
                completed[index]=dict(id=item['id'],base_rewards=rewards[:2],trained_rewards=rewards[2:],
                    base_valid=sum(d is not None for d in drawings[:2]),trained_valid=sum(d is not None for d in drawings[2:]),**diagnostics)
                prefix=[]
                for i in range(len(items)):
                    if i not in completed:break
                    prefix.append(completed[i])
                write_json(root/'evaluation.json',dict(checkpoint=manifest,samples_per_model=2,
                    complete=len(prefix)==len(items),expected_prompts=len(items),
                    note='Frozen same-family verifier; not an independent quality benchmark.',results=prefix))
        await asyncio.gather(*(one(index,item) for index,item in enumerate(items)))
        gallery(root)
        session_status = "success"
    finally:
        verifier.close()
        with contextlib.suppress(Exception):
            await service.close(session_status)


async def generate(args):
    if not args.checkpoint or not args.subject:
        raise ValueError("generate needs --checkpoint checkpoint.json and --subject")
    manifest = json.loads(Path(args.checkpoint).read_text())
    await verify_checkpoint(manifest["sampler_path"])
    root = Path(args.out)
    if root.exists() and any(root.iterdir()):
        raise ValueError("choose a new output directory")
    root.mkdir(parents=True, exist_ok=True)
    service = tinker.ServiceClient(display_name="ink-art-generation")
    sampler = await service.create_sampling_client(model_path=manifest["sampler_path"])
    renderer = get_renderer("tml_v0", get_tokenizer(FREE_MODEL))
    item = dict(id="requested", kind=args.kind,
                prompt=f"Draw {args.subject}. Format: {args.kind}.")
    _, _, drawings, records = await sample(sampler, renderer, item, args.group_size,
        args.max_tokens, args.seed, root, "trained")
    judge_protocol=manifest['config'].get('judge_protocol','v1')
    verifier = Verifier(args.concurrency,repeats=evaluation_repeats(manifest['config']),
                        protocol=judge_protocol)
    session_status = "errored"
    try:
        rewards, verdicts = await rewards_for(verifier, item["prompt"], drawings)
        valid = [i for i, drawing in enumerate(drawings) if drawing is not None]
        if not valid:
            raise ValueError("No valid drawings; no selected artwork was exported")
        selected = max(valid, key=lambda index: rewards[index])
        art.save(drawings[selected], root / "selected")
        for (folder, record), reward in zip(records, rewards):
            record["reward"] = reward
            write_json(folder / "record.json", record)
        write_json(root / "selection.json", dict(checkpoint=manifest, selected=selected,
                   rewards=rewards, verdicts=verdicts, review="Review the drawing before publishing"))
        session_status = "success"
    finally:
        verifier.close()
        gallery(root)
        with contextlib.suppress(Exception):
            await service.close(session_status)


def export(args):
    from tinker_cookbook import weights

    if not args.checkpoint:
        raise ValueError("export needs --checkpoint checkpoint.json")
    manifest = json.loads(Path(args.checkpoint).read_text())
    asyncio.run(verify_checkpoint(manifest["sampler_path"]))
    root = Path(args.out)
    if root.exists() and any(root.iterdir()):
        raise ValueError("choose an empty adapter output directory")
    weights.download(tinker_path=manifest["sampler_path"], output_dir=str(root))
    write_json(root / "training-manifest.json", manifest)
    print(f"Downloaded adapter to {root}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("plan", "dataset", "preflight", "train", "baseline", "evaluate", "generate", "export", "gallery"))
    parser.add_argument("--out", default="art-runs/ink-pilot")
    parser.add_argument("--key-file", default=os.environ.get("TINKER_API_KEY_FILE"))
    parser.add_argument("--steps", type=int, default=12)
    parser.add_argument("--group-size", type=int, default=4)
    parser.add_argument("--max-tokens", type=int, default=8192)
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--seed", type=int, default=17)
    parser.add_argument("--prompts-per-step",type=int,default=1)
    parser.add_argument("--group-concurrency",type=int,default=2)
    parser.add_argument("--keep-checkpoints",type=int,default=0)
    parser.add_argument("--judge-fixtures")
    parser.add_argument("--initial-audit")
    parser.add_argument("--calibration-report")
    parser.add_argument("--wait-for-baseline",action="store_true")
    parser.add_argument("--resume-baseline",action="store_true")
    parser.add_argument("--resume-evaluation",action="store_true")
    parser.add_argument("--verifier-repeats",type=int,default=1)
    parser.add_argument("--uncertainty-gate",action="store_true")
    parser.add_argument("--judge-protocol",choices=PROTOCOLS,default='v1')
    parser.add_argument("--dataset", choices=("pilot", "v2", "v3", "v4", "v5", "v5-art"), default="pilot")
    parser.add_argument("--checkpoint-every", type=int, help="default: 4 pilot / 32 v2 steps")
    parser.add_argument("--evaluate-checkpoints", action="store_true",
                        help="evaluate each saved checkpoint using --baseline-dir; full split at the end")
    parser.add_argument("--resume", help="checkpoint.json from an interrupted or shorter run")
    parser.add_argument("--checkpoint", help="checkpoint.json for the held-out comparison")
    parser.add_argument("--baseline-dir", help="completed baseline cache for equal-sample evaluation")
    parser.add_argument("--eval-limit", type=int, help="fixed prefix of held-out prompts for progress probes")
    parser.add_argument("--subject", help="subject for generate")
    parser.add_argument("--kind", choices=tuple(art.VIEWBOXES), default="cover")
    args = parser.parse_args()
    if args.checkpoint_every is None:
        args.checkpoint_every = 4 if args.dataset == "pilot" else 32
    token_limit=32768 if args.dataset in {'v4','v5','v5-art'} else 16384
    if not (1 <= args.steps <= (24 if args.dataset == "pilot" else 800) and 2 <= args.group_size <= 5
            and 1 <= args.concurrency <= 64 and 512 <= args.max_tokens <= token_limit
            and 1 <= args.prompts_per_step <= 8 and 1 <= args.group_concurrency <= 8):
        parser.error(f"limits: pilot steps 1–24 (expanded up to 800), group size 2–5, concurrency 1–64, tokens 512–{token_limit}, prompts per step 1–8")
    if args.checkpoint_every < 1:
        parser.error("checkpoint interval must be positive")
    max_repeats=8 if protocol_spec(args.judge_protocol)['mode']=='pointwise' else 3
    if not 1<=args.verifier_repeats<=max_repeats or (args.uncertainty_gate and args.verifier_repeats<2):
        parser.error(f'verifier repeats 1–{max_repeats}; uncertainty gate requires at least 2')
    if args.eval_limit is not None and not 1 <= args.eval_limit <= len(prompts.dataset("heldout", args.dataset)):
        parser.error("eval limit must be between 1 and the number of held-out prompts")
    if args.command == "dataset":
        root = Path(args.out)
        for split in ("train", "heldout"):
            rows = prompts.dataset(split, args.dataset)
            write_json(root / f"{split}.json", rows)
            print(f"{split}: {len(rows)} prompts → {root / f'{split}.json'}")
        return
    if args.command == "plan":
        calls=(args.group_size*3*args.verifier_repeats if protocol_spec(args.judge_protocol)['mode']=='pointwise'
               else args.group_size*(args.group_size-1)//2*3*2*args.verifier_repeats)
        print(json.dumps(dict(model=FREE_MODEL, steps=args.steps,
            policy_samples=args.steps * args.group_size * args.prompts_per_step,
            prompts_per_step=args.prompts_per_step,max_verifier_calls=args.steps * calls * args.prompts_per_step,
            dataset=args.dataset, train_prompts=len(prompts.dataset("train", args.dataset)),
            heldout_prompts=len(prompts.dataset("heldout", args.dataset)),
            checkpoint_ttl_days=7 if args.dataset=="pilot" else 14, calls_made=0), indent=2))
        return
    if args.command == "gallery":
        gallery(Path(args.out))
        return
    if args.key_file:
        os.environ["TINKER_API_KEY"] = Path(args.key_file).read_text().strip()
    try:
        access = preflight()
        if args.command == "preflight":
            print(json.dumps(access, indent=2))
        elif args.command == "train":
            asyncio.run(train(args, access))
        elif args.command == "baseline":
            asyncio.run(baseline(args))
        elif args.command == "evaluate":
            asyncio.run(evaluate(args))
        elif args.command == "export":
            export(args)
        else:
            asyncio.run(generate(args))
    except KeyboardInterrupt:
        print("Interrupted. Resume from the most recent checkpoint.json.", file=sys.stderr)
        raise SystemExit(130)
    except Exception as exc:
        message = str(exc)
        key = os.environ.get("TINKER_API_KEY")
        if key:
            message = message.replace(key, "[redacted]")
        print(f"Stopped: {type(exc).__name__}: {message}", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
