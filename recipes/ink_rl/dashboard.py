"""Local read-only experiment dashboard. No credentials or API calls in this server."""

from __future__ import annotations

import argparse
import base64
import json
import math
import mimetypes
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from .dataset_stats import summarize as dataset_summary


def read(path, default=None):
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return default


def lines(path):
    try:
        result = []
        for line in path.read_text().splitlines():
            try:
                result.append(json.loads(line))
            except ValueError:
                pass  # A live writer may not have finished the last line.
        return result
    except OSError:
        return []


def mean(values):
    values = [v for v in values if isinstance(v, (int, float)) and math.isfinite(v)]
    return sum(values) / len(values) if values else None


def token_mean(rows, key):
    measured = [r for r in rows if r.get(key) is not None and r.get("diagnostic_tokens", 0) > 0]
    tokens = sum(r["diagnostic_tokens"] for r in measured)
    return sum(r[key] * r["diagnostic_tokens"] for r in measured) / tokens if tokens else None


def asset_path(root, relative):
    path = (root / relative).resolve()
    if path.is_relative_to(root) and path.suffix in {".svg", ".png"} and path.is_file():
        return path
    return None


def collect(root, settings=None):
    if settings is None:
        settings = read(root / "full-dashboard.json")
        if settings is None:
            settings = read(root / "dashboard.json", {})
    run_names = settings.get("runs", ["smoke-diverse-20261228", "pilot-20261228"])
    steps, checkpoints, training_rollouts = {}, {}, {}
    config, status = settings.get('planned_config',{}), {}
    frozen = next((value for name in reversed(run_names)
                   if (value := read(root/name/'prompts.json'))),None)
    catalog={row['id']:row for rows in (frozen or {}).values() for row in rows}

    def metadata(identifier):
        row=catalog.get(identifier,{})
        return {key:row[key] for key in ('domain','kind','subject') if key in row}

    def asset(path):
        return "/assets/" + str(path.relative_to(root)) if path.exists() else None

    for name in run_names:
        run = root / name
        config = read(run / "config.json", config)
        status = read(run / "status.json", {"status": settings.get('state','running')})
        for metric in lines(run / "metrics.jsonl"):
            step = metric["step"]
            steps[step] = {**metric, "reward": mean(metric.get("rewards", [])),
                           "valid_rate": metric.get("valid", 0) / max(1, metric.get("total", 1))}
            cards = []
            for record_path in sorted((run / f"step-{step:04d}").glob("**/record.json")):
                record = read(record_path, {})
                identifier=record_path.parent.parent.name
                cards.append({"id":identifier,**metadata(identifier),"prompt": record.get("prompt", ""),
                              "image": asset(record_path.parent / "art.svg"),
                              "reward": record.get("reward"), "error": record.get("error"),
                              "valid": record.get("valid", False)})
            training_rollouts[step] = cards
        for checkpoint in lines(run / "checkpoints.jsonl"):
            checkpoints[checkpoint["step"]] = True

    evaluations, evaluation_rollouts = {}, {}
    for path in sorted(root.glob("*/evaluation.json"), key=lambda p: p.stat().st_mtime):
        if settings.get('evaluation_prefix') and not path.parent.name.startswith(settings['evaluation_prefix']):continue
        excluded=settings.get('exclude_evaluation_prefix')
        if excluded and path.parent.name.startswith(tuple(excluded) if isinstance(excluded,list) else excluded):continue
        evaluation = read(path, {})
        if "checkpoint" not in evaluation:
            continue
        step = evaluation["checkpoint"]["step"]
        results = evaluation.get("results", [])
        # Keep the curve on the same fixed prefix even when a final full eval
        # adds more subjects. All full-eval drawings remain in the sketchbook.
        probe_size = settings.get("probe_size", 4)
        probe = results[:probe_size]
        expected = min(probe_size, evaluation.get("expected_prompts", 12))
        evaluations[step] = dict(step=step, reward=mean([v for r in probe for v in r["trained_rewards"]]),
            base_reward=mean([v for r in probe for v in r["base_rewards"]]),
            entropy_estimate=token_mean(probe, "entropy_estimate"),
            kl_base_k3=token_mean(probe, "kl_base_k3"),
            prompts=len(probe), expected=expected, full_prompts=len(results),
            full_expected=evaluation.get("expected_prompts", 12),
            full_complete=evaluation.get("complete", False),
            full_reward=mean([v for r in results for v in r["trained_rewards"]]),
            full_base_reward=mean([v for r in results for v in r["base_rewards"]]),
            full_valid=sum(r.get("trained_valid", 0) for r in results),
            full_base_valid=sum(r.get("base_valid", 0) for r in results),
            complete=len(probe) == expected)
        evaluation_rollouts[step] = []
        for row in results:
            cards = {"id": row["id"], **metadata(row['id']), "base": [], "trained": []}
            for label in ("base", "trained"):
                for i in range(2):
                    folder = path.parent / row["id"] / f"{label}-{i:02d}"
                    record = read(folder / "record.json", {})
                    cards["prompt"] = record.get("prompt", row["id"])
                    cards[label].append(dict(image=asset(folder / "art.svg"),
                        reward=row[f"{label}_rewards"][i], error=record.get("error")))
            evaluation_rollouts[step].append(cards)

    # Baseline rollouts can be inspected before the first evaluation finishes.
    baseline_dir = root / settings.get("baseline", "baseline-20261228")
    base_cards = []
    for folder in sorted(baseline_dir.glob("heldout-*")):
        cards = {"id": folder.name, **metadata(folder.name), "base": [], "trained": []}
        for i in range(2):
            record = read(folder / f"base-{i:02d}" / "record.json")
            if record is None:
                continue
            cards["prompt"] = record.get("prompt", folder.name)
            cards["base"].append(dict(image=asset(folder / f"base-{i:02d}" / "art.svg"),
                                      reward=None, error=record.get("error")))
        if cards["base"]:
            base_cards.append(cards)
    evaluation_rollouts[0] = base_cards
    ordered = [steps[k] for k in sorted(steps)]
    latest = max(steps, default=0)
    audits=[]
    for name in run_names:
        for path in sorted((root/name).glob('judge-*.json')):
            value=read(path,{})
            if 'checks' in value:
                audits.append({k:v for k,v in value.items() if k not in ('rows','raw_rows')})
    precision=read(root/settings['precision_file']) if settings.get('precision_file') else None
    if settings.get('audit_file') and not audits:
        value=read(root/settings['audit_file'],{})
        if 'checks' in value:audits.append({k:v for k,v in value.items() if k not in ('rows','raw_rows')})
    for name in run_names:
        for path in sorted((root/name).glob('precision-*.json')):
            precision=read(path,precision)
    supervisor=read(root/'full-supervisor.json',{}) if settings.get('supervised') else {}
    if supervisor.get('state')=='blocked':
        status={**status,'status':'paused for review'}
    elif supervisor.get('state')=='checking judge':
        status={**status,'status':'checking judge'}
    progress=None
    attempted=status.get('attempted_step',0)
    if attempted>latest and run_names:
        records=[read(p,{}) for p in (root/run_names[-1]/f'step-{attempted:04d}').glob('**/record.json')]
        done={r.get('prompt') for r in records if 'reward' in r}
        progress=dict(step=attempted,groups_complete=len(done),groups_total=config.get('prompts_per_step',1))
    preview=[]
    if settings.get('preview_dir') and not ordered:
        directory=root/settings['preview_dir']
        preview_plan=read(directory/'plan.json',{})
        for item in preview_plan.get('items',[]):
            cards=[]
            for i in range(preview_plan.get('samples',preview_plan.get('samples_per_brief',2))):
                folder=directory/item['id']/f'base-{i:02d}'
                record=read(folder/'record.json')
                cards.append(dict(image=asset(folder/'art.svg') if record and record.get('valid') else None,
                    error=record.get('error') if record else 'Sampling…',valid=bool(record and record.get('valid'))))
            preview.append(dict(id=item['id'],prompt=item['prompt'],subject=item['subject'],kind=item['kind'],domain=item.get('domain'),cards=cards))
    panel=read(root/settings['panel_file'],{}) if settings.get('panel_file') else {}
    panel={k:panel[k] for k in ('kind','reviewers','shared_model_family','sample_pairs','agreement_pairs','disagreements','reviewer_checks','reviews','note') if k in panel}
    calibration=read(root/settings['calibration_file'],{}) if settings.get('calibration_file') else {}
    calibration={k:calibration[k] for k in ('passed','consensus_pairs','agreement','raw_choice_agreement','raw_consensus_pairs','by_split','validity_by_hint','note') if k in calibration}
    distribution=dataset_summary(frozen,config.get('dataset'),[c for cards in training_rollouts.values() for c in cards])
    next_plan=read(root/settings['next_dataset_file']) if settings.get('next_dataset_file') else None
    next_distribution=dataset_summary(next_plan.get('prompts'),next_plan.get('version')) if next_plan else None
    return dict(title="Ink lab", model="Inkling 2 Mini", state=status.get("status", "running"),
        step=latest, target=config.get("steps", settings.get('target',12)), updates=sum(bool(m.get("updated")) for m in ordered),
        config=config, steps=ordered, evaluations=[evaluations[k] for k in sorted(evaluations)],
        judge_checks=audits[-1] if audits else None, judge_precision=precision,
        progress=progress, supervisor={k:supervisor[k] for k in ('state','updated_at','reason') if k in supervisor},
        checkpoints=sorted(checkpoints), training_rollouts=training_rollouts,
        evaluation_rollouts=evaluation_rollouts,
        dataset={s:distribution[s] for s in ('train','heldout')} if distribution else settings.get("dataset", {"train":48,"heldout":12}),
        dataset_distribution=distribution,next_dataset_distribution=next_distribution,
        references=settings.get('references',[]),stage_note=settings.get('stage_note',''),
        preview_rollouts=preview,panel_review=panel,calibration_summary=calibration,
        next_dataset=settings.get("next_dataset", {"train":256,"heldout":50}))


def snapshot(root, output):
    """One portable HTML file with measured data and drawings, no API access."""
    state = collect(root)
    state["snapshot_at"] = datetime.now(timezone.utc).isoformat()

    def inline(value):
        if isinstance(value, dict):
            for key, item in value.items():
                if key == "image" and isinstance(item, str) and item.startswith("/assets/"):
                    path = asset_path(root, item.removeprefix("/assets/"))
                    if path:
                        mime = mimetypes.guess_type(path)[0]
                        value[key] = f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()
                else:
                    inline(item)
        elif isinstance(value, list):
            for item in value:
                inline(item)

    inline(state)
    payload = json.dumps(state, allow_nan=False).replace("<", "\\u003c")
    page = Path(__file__).with_name("dashboard.html").read_text()
    page = page.replace("<script>", "<script>globalThis.INK_SNAPSHOT=" + payload + ";\n", 1)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(page)
    print(f"Saved portable dashboard: {output}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path("art-runs"))
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--snapshot", type=Path, help="save standalone HTML instead of starting a server")
    args = parser.parse_args()
    root = args.root.resolve()
    if args.snapshot:
        snapshot(root, args.snapshot)
        return
    page = Path(__file__).with_name("dashboard.html").read_bytes()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            route = unquote(urlsplit(self.path).path)
            if route == "/":
                content, mime = page, "text/html; charset=utf-8"
            elif route == "/api/state":
                content = json.dumps(collect(root), allow_nan=False).encode()
                mime = "application/json"
            elif route.startswith("/assets/"):
                path = asset_path(root, route.removeprefix("/assets/"))
                if path is None:
                    self.send_error(404)
                    return
                content, mime = path.read_bytes(), mimetypes.guess_type(path)[0]
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def log_message(self, *args):
            pass

    print(f"Ink dashboard listening on 0.0.0.0:{args.port}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
