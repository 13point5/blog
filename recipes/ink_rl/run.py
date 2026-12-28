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
from .verifier import FREE_MODEL, Verifier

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


async def sample(sampler, renderer, item, count, max_tokens, seed, root, source):
    prompt = renderer.build_generation_prompt([
        {"role": "system", "content": prompts.system_prompt(item["kind"])},
        {"role": "user", "content": item["prompt"]}], effort=0.7)
    print(f"Sampling {count} {source} drawings: {item['id']}", flush=True)
    # The native API can reuse a request's explicit seed for all its samples.
    # Separate seeded requests make the group diverse and reproducible.
    results = await asyncio.gather(*(sampler.sample(prompt=prompt, num_samples=1,
        sampling_params=tinker.SamplingParams(max_tokens=max_tokens, seed=seed * 100 + i,
                                              temperature=1, stop=renderer.get_stop_sequences()))
        for i in range(count)))
    sequences = [result.sequences[0] for result in results]
    drawings, records = [], []
    for i, sequence in enumerate(sequences):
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
            drawing = art.render(get_text_content(message), item["kind"])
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
    if len(groups) >= 2:
        print(f"Scoring {len(groups)} distinct drawings in both orders on three criteria", flush=True)
        scores, verdicts = await verifier.score(request, [drawings[g[0]].png for g in groups])
        for indices, score in zip(groups, scores):
            for index in indices:
                rewards[index] = 0.1 + 0.9 * score
    elif valid:
        # One valid output earns only the schema/render gate, no invented visual score.
        for index in valid:
            rewards[index] = 0.1
    return rewards, dict(valid_indices=valid, unique_groups=groups, comparisons=verdicts)


async def checkpoint(client, root, step, config, updates):
    # Long runs must recheck headroom, not rely on the initial zero-rate check.
    storage = await tinker.AdminClient().get_current_checkpoint_storage_usage()
    enforce_free_storage(storage)
    name = f"ink-{step:06d}"
    # Seven-day TTL on pilot checkpoints; download/promote a selected adapter later.
    state = await client.save_state(name, ttl_seconds=604800)
    sampler = await client.save_weights_for_sampler(name, ttl_seconds=604800)
    manifest = dict(step=step, optimizer_steps=updates, model=FREE_MODEL, state_path=state.path,
                    sampler_path=sampler.path, ttl_seconds=604800, config=config,
                    saved_at=datetime.now(timezone.utc).isoformat())
    write_json(root / "checkpoint.json", manifest)
    with (root / "checkpoints.jsonl").open("a") as stream:
        stream.write(json.dumps(manifest) + "\n")
    print(f"Saved step {step}: {sampler.path}", flush=True)


async def train(args, access):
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
                  effort=0.7, loss="importance_sampling", verifier_repeats=2, criteria=3,
                  checkpoint_every=getattr(args, "checkpoint_every", 4))
    write_json(root / "config.json", config)
    write_json(root / "preflight.json", access)
    write_json(root / "prompts.json", {split: prompts.dataset(split, dataset_version) for split in ("train", "heldout")})
    service = tinker.ServiceClient(display_name="paper-and-ink-rl")
    start = 0
    updates = 0
    if args.resume:
        previous = json.loads(Path(args.resume).read_text())
        await verify_checkpoint(previous["state_path"])
        if previous["config"].get("dataset", "pilot") != dataset_version:
            raise ValueError("resume configuration differs: dataset")
        for key in ("model", "group_size", "learning_rate", "rank", "seed", "max_tokens", "effort"):
            if config[key] != previous["config"][key]:
                raise ValueError(f"resume configuration differs: {key}")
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
    verifier = Verifier(concurrency=args.concurrency)
    reference = await service.create_sampling_client(base_model=FREE_MODEL)
    pool = prompts.dataset("train", dataset_version)
    step = start
    session_status = "errored"
    try:
        for step in range(start + 1, args.steps + 1):
            started = time.monotonic()
            order = list(pool)
            random.Random(args.seed + (step - 1) // len(pool)).shuffle(order)
            item = order[(step - 1) % len(pool)]
            sampler = await client.save_weights_and_get_sampling_client()
            prompt, sequences, drawings, records = await sample(
                sampler, renderer, item, args.group_size, args.max_tokens, args.seed + step,
                root / f"step-{step:04d}", "policy")
            sampled = time.monotonic()
            diagnostics_task = asyncio.create_task(distribution_metrics(reference, prompt, sequences))
            rewards, verdicts = await rewards_for(verifier, item["prompt"], drawings)
            diagnostics = await diagnostics_task
            graded = time.monotonic()
            advantages = centered_advantages(rewards)
            updated = any(abs(a) > 1e-8 for a in advantages)
            if updated:
                print(f"Applying optimizer update at step {step}", flush=True)
                data = [make_datum(prompt.to_ints(), sequence, advantage)
                        for sequence, advantage in zip(sequences, advantages)]
                forward = client.forward_backward(data, loss_fn="importance_sampling")
                optimizer = client.optim_step(tinker.AdamParams(learning_rate=4e-5))
                await forward
                await optimizer
                updates += 1
            for (folder, record), reward in zip(records, rewards):
                record["reward"] = reward
                write_json(folder / "record.json", record)
            write_json(root / f"step-{step:04d}" / "verdicts.json", verdicts)
            metric = dict(step=step, prompt_id=item["id"], rewards=rewards, updated=updated,
                          valid=sum(d is not None for d in drawings), total=len(drawings),
                          mean_tokens=sum(len(s.tokens) for s in sequences) / len(sequences),
                          sampling_seconds=sampled-started, grading_seconds=graded-sampled,
                          step_seconds=time.monotonic()-started, **diagnostics)
            with (root / "metrics.jsonl").open("a") as stream:
                stream.write(json.dumps(metric) + "\n")
            gallery(root)
            print(json.dumps(metric), flush=True)
            if step % config["checkpoint_every"] == 0 or step == args.steps:
                await checkpoint(client, root, step, config, updates)
                if getattr(args, "evaluate_checkpoints", False):
                    eval_args = argparse.Namespace(**{**vars(args),
                        "checkpoint": str(root / "checkpoint.json"),
                        "out": str(root.parent / f"{root.name}-eval-{step:06d}"),
                        "eval_limit": None if step == args.steps else (args.eval_limit or 4)})
                    await evaluate(eval_args)
        write_json(root / "status.json", dict(status="complete" if updates else "no_learning_signal",
                                              step=step, optimizer_steps=updates))
        session_status = "success"
    except BaseException:
        # Previously saved state remains resumable. Do not label a failed run complete.
        write_json(root / "status.json", dict(status="interrupted", attempted_step=step,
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


def evaluation_config(args):
    return dict(model=FREE_MODEL, max_tokens=args.max_tokens, seed=args.seed,
                effort=0.7, temperature=1, samples=2,
                prompts=prompts.dataset("heldout", getattr(args, "dataset", "pilot")))


async def baseline(args):
    root = Path(args.out)
    if root.exists() and any(root.iterdir()):
        raise ValueError("choose a fresh baseline directory")
    root.mkdir(parents=True, exist_ok=True)
    service = tinker.ServiceClient(display_name="ink-heldout-base-cache")
    status = "errored"
    try:
        sampler = await service.create_sampling_client(base_model=FREE_MODEL)
        renderer = get_renderer("tml_v0", get_tokenizer(FREE_MODEL))
        for index, item in enumerate(evaluation_config(args)["prompts"]):
            await sample(sampler, renderer, item, 2, args.max_tokens, args.seed + index, root, "base")
            gallery(root)
        write_json(root / "baseline.json", evaluation_config(args))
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
    if (root / "evaluation.json").exists():
        raise ValueError("choose a fresh evaluation output directory")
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
    verifier = Verifier(args.concurrency)
    reference = await service.create_sampling_client(base_model=FREE_MODEL)
    summary = []
    items = evaluation_config(args)["prompts"]
    if args.eval_limit:
        items = items[:args.eval_limit]
    session_status = "errored"
    try:
        for index, item in enumerate(items):
            drawings, records = [], []
            diagnostics = {}
            if args.baseline_dir:
                drawings, records = cached_baseline(Path(args.baseline_dir), root, item)
            for label, sampler in samplers.items():
                prompt, sequences, ds, rs = await sample(sampler, renderer, item, 2, args.max_tokens,
                                           args.seed + index, root, label)
                if label == "trained":
                    diagnostics = await distribution_metrics(reference, prompt, sequences)
                drawings.extend(ds)
                records.extend(rs)
            rewards, verdicts = await rewards_for(verifier, item["prompt"], drawings)
            for (folder, record), reward in zip(records, rewards):
                record["reward"] = reward
                write_json(folder / "record.json", record)
            write_json(root / item["id"] / "verdicts.json", verdicts)
            summary.append(dict(id=item["id"], base_rewards=rewards[:2], trained_rewards=rewards[2:],
                                base_valid=sum(d is not None for d in drawings[:2]),
                                trained_valid=sum(d is not None for d in drawings[2:]), **diagnostics))
            write_json(root / "evaluation.json", dict(checkpoint=manifest, samples_per_model=2,
                complete=len(summary)==len(items), expected_prompts=len(items),
                note="Frozen same-family verifier; not an independent quality benchmark.", results=summary))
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
    verifier = Verifier(args.concurrency)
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
    parser.add_argument("--dataset", choices=("pilot", "v2"), default="pilot")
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
    if not (1 <= args.steps <= (24 if args.dataset == "pilot" else 800) and 2 <= args.group_size <= 5
            and 1 <= args.concurrency <= 8 and 512 <= args.max_tokens <= 16384):
        parser.error("limits: pilot steps 1–24 (v2 up to 800), group size 2–5, concurrency 1–8, tokens 512–16384")
    if args.checkpoint_every < 1:
        parser.error("checkpoint interval must be positive")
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
        calls = args.group_size * (args.group_size - 1) // 2 * 3 * 2
        print(json.dumps(dict(model=FREE_MODEL, steps=args.steps,
            policy_samples=args.steps * args.group_size, max_verifier_calls=args.steps * calls,
            dataset=args.dataset, train_prompts=len(prompts.dataset("train", args.dataset)),
            heldout_prompts=len(prompts.dataset("heldout", args.dataset)),
            checkpoint_ttl_days=7, calls_made=0), indent=2))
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
