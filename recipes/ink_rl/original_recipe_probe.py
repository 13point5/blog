"""Bounded, base-model comparison using the pinned OpenVerify renderer/verifier.

No optimizer updates. Upstream sources are imported from a separate checkout.
The two verifier arms differ only in their rubric and domain wording. Parser
instrumentation observes fallback use without changing the returned scores.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import importlib
import json
import os
import statistics
import subprocess
import sys
import threading
import time
import types
from dataclasses import asdict
from pathlib import Path

import tinker
from PIL import Image
from tinker_cookbook.renderers import get_renderer, get_text_content
from tinker_cookbook.tokenizer_utils import get_tokenizer

from . import art, prompts
from .calibrate import UPSTREAM_COMMIT
from .run import preflight, write_json
from .verifier import FREE_MODEL, INK_V2_CRITERIA

IDS = ('train-05-icon', 'train-06-icon', 'train-08-cover')
STYLE = ('Use monochrome pen-and-ink: dark ink #211f1c on warm paper #f9f5eb. '
         'Leave generous empty paper, use sparse deliberate contours, and omit '
         'color washes, lettering, frames and watermarks.')


def upstream_modules(path):
    actual = subprocess.check_output(['git', '-C', str(path), 'rev-parse', 'HEAD'], text=True).strip()
    if actual != UPSTREAM_COMMIT:
        raise ValueError('Unreviewed upstream revision')
    if subprocess.check_output(['git', '-C', str(path), 'diff', 'HEAD', '--',
                                'assets.py', 'render.py', 'prompts.py', 'verifier.py']):
        raise ValueError('Modified upstream source')
    name = 'tinker_cookbook.recipes.paint_rl'
    package = types.ModuleType(name)
    package.__path__ = [str(path.resolve())]
    sys.modules[name] = package
    return {key: importlib.import_module(name + '.' + key)
            for key in ('assets', 'prompts', 'render', 'verifier')}


def plan(root, upstream, p5_prompt='literal'):
    items = [dict(item, prompt=item['prompt'] + ' ' + STYLE)
             for item in prompts.dataset('train', 'v3') if item['id'] in IDS]
    value = dict(upstream_commit=UPSTREAM_COMMIT, model=FREE_MODEL, items=items,
        samples_per_brief=5, seed=27410, effort=.7, temperature=1, max_tokens=8192,
        formats=['native', 'p5'], p5_canvas=512,
        p5_system_prompt=upstream['prompts'].system_prompt(512),
        native_system_prompts={item['kind']: prompts.system_prompt(item['kind']) for item in items},
        verifier=dict(pair_passes=4, criteria=3, temperature=1, effort=.2,
                      image_size=448, max_tokens=8192, grade_scale='A-T',
                      original_criteria=upstream['verifier'].DEFAULT_CRITERIA,
                      ink_prompt_criteria=INK_V2_CRITERIA),
        limitations=['Base-model feasibility screen, not a training comparison.',
                     'No independent evaluator; self-judge scores are diagnostic.',
                     'Native arm uses the same 8192-token cap, versus 16384 in the paused run.',
                     'Original p5 system prompt and 512-square canvas are unchanged.',
                     'The free 64K endpoint and system Chromium are operational differences.'])
    if p5_prompt == 'ink':
        original = value['p5_system_prompt']
        prefix, separator, _ = original.partition('Painting advice:')
        if not separator:
            raise ValueError('Upstream policy prompt changed')
        value['p5_system_prompt'] = prefix.replace('paints watercolors', 'draws pen-and-ink illustrations') + (
            'Drawing advice: Use only dark ink #211f1c on warm paper #f9f5eb. '
            'Use brush.noFill(), pen or rotring contours, and sparse deliberate hatching. '
            'Do not use watercolor washes, filled silhouettes, pigment bleed or texture. '
            'Keep the requested subject recognizable with clean, slightly irregular contours '
            'and generous empty paper. Simplify detail so icons remain legible at 56 pixels. '
            'For a cover, arrange the subject horizontally within the square canvas. '
            'Do not add lettering, frames or watermarks. Keep the sketch compact.\n')
        value['p5_prompt_adaptation'] = 'Ink role and drawing advice only; unchanged API allowlist, canvas and renderer.'
        value['limitations'][3] = 'p5 system wording adapted to ink; the 512-square canvas and renderer are unchanged.'
    path = root / 'plan.json'
    if path.exists() and json.loads(path.read_text()) != value:
        raise ValueError('Probe plan changed after results were collected')
    write_json(path, value)
    return value


async def generate(args, upstream, setup):
    module = upstream['render']
    # Only the installed executable is different; all rendering and gates are upstream.
    class SystemChromiumRenderer(module.SketchRenderer):
        async def start(self):
            async with self._lock:
                if self._browsers:
                    return
                from playwright.async_api import async_playwright
                self._playwright = await async_playwright().start()
                for _ in range(self.n_browsers):
                    self._browsers.append(await self._playwright.chromium.launch(
                        executable_path='/usr/bin/chromium', args=module._CHROMIUM_ARGS))

    painter = SystemChromiumRenderer(canvas_size=512, max_concurrency=4, n_browsers=2, timeout_s=300)
    service = tinker.ServiceClient(display_name='ink-original-recipe-feasibility')
    sampler = await service.create_sampling_client(base_model=FREE_MODEL)
    renderer = get_renderer('tml_v0', get_tokenizer(FREE_MODEL))
    semaphore = asyncio.Semaphore(12)

    async def one(item, arm, i, position):
        folder = args.out / item['id'] / f'{arm}-{i:02d}'
        if (folder / 'record.json').exists():
            return
        system = setup['p5_system_prompt'] if arm == 'p5' else prompts.system_prompt(item['kind'])
        model_input = renderer.build_generation_prompt([
            {'role': 'system', 'content': system}, {'role': 'user', 'content': item['prompt']}], effort=.7)
        seed = setup['seed'] + position * 100 + i
        started = time.monotonic()
        record = dict(id=item['id'], arm=arm, sample=i, seed=seed, prompt=item['prompt'], valid=False)
        try:
            async with semaphore:
                result = await sampler.sample(prompt=model_input, num_samples=1,
                    sampling_params=tinker.SamplingParams(max_tokens=8192, temperature=1,
                                                         seed=seed, stop=renderer.get_stop_sequences()))
            sequence = result.sequences[0]
            record['tokens'] = len(sequence.tokens)
            if sequence.stop_reason == 'length':
                raise ValueError('truncated response')
            message, termination = renderer.parse_response(sequence.tokens)
            if not termination.is_stop_sequence:
                raise ValueError('incomplete response')
            # Persist only the final drawing/code, never model reasoning.
            final = get_text_content(message)
            folder.mkdir(parents=True, exist_ok=True)
            if arm == 'native':
                drawing = art.render(final, item['kind'])
                art.save(drawing, folder / 'art')
                record.update(valid=True, ink_fraction=drawing.ink_fraction)
            else:
                code = module.extract_code(final)
                if not code:
                    raise ValueError('no JavaScript sketch')
                (folder / 'sketch.js').write_text(code)
                rendered = await painter.render(code)
                if rendered.png:
                    (folder / 'art.png').write_bytes(rendered.png)
                record.update(valid=rendered.ok, error=rendered.error,
                              brush_calls=rendered.n_brush_calls, blank=rendered.blank,
                              render_seconds=rendered.duration_s, code_characters=len(code),
                              length_ok=300 <= len(code) <= 8000)
        except Exception as exc:
            # Errors may contain transport details; store only bounded model/render errors.
            record['error'] = str(exc)[:500] if isinstance(exc, ValueError) else type(exc).__name__
        record['seconds'] = time.monotonic() - started
        write_json(folder / 'record.json', record)
        print(f"{item['id']} {arm}-{i:02d}: {'valid' if record['valid'] else record.get('error')}", flush=True)

    try:
        await asyncio.gather(*(one(item, arm, i, position)
            for position, item in enumerate(setup['items']) for arm in setup['formats'] for i in range(5)
            if not (args.skip_native and arm == 'native')))
    finally:
        await painter.close()


async def score(args, upstream, setup):
    from llm_verifier import fine_grained_reward as fgr
    u = upstream['verifier']
    original_criteria, original_note = u.DEFAULT_CRITERIA, u.pairwise_note
    original_extract = fgr.extract_score
    stats = dict(score_tags=0, probability_grades=0, fallback_grades=0)
    lock = threading.Lock()

    def observed_extract(text, tokens, probabilities, tag):
        values = fgr._find_tag_logprobs(tokens, probabilities, tag) or []
        usable = any(token.strip().lstrip('>').strip() in fgr.SCALE['valid_tokens'] for token, _ in values)
        with lock:
            stats['score_tags'] += 1
            stats['probability_grades' if usable else 'fallback_grades'] += 1
        return original_extract(text, tokens, probabilities, tag)

    fgr.extract_score = observed_extract
    # Fixed selection rule: lowest-index valid p5 sample, never the best-scoring one.
    anchors = {}
    for item in setup['items']:
        for i in range(5):
            folder = args.out / item['id'] / f'p5-{i:02d}'
            if json.loads((folder / 'record.json').read_text())['valid']:
                anchors[item['id']] = folder
                break
    controls = {}
    for name, anchor in anchors.items():
        blank = args.out / 'controls' / name / 'blank'
        blank.mkdir(parents=True, exist_ok=True)
        Image.new('RGB', Image.open(anchor/'art.png').size, '#f9f5eb').save(blank/'art.png')
        write_json(blank/'record.json', dict(valid=True, source='known blank control'))
        controls[name] = [('blank', blank), ('identical', anchor)]
        wrong = next((other for key, other in anchors.items() if key != name), None)
        if wrong is not None:
            controls[name].append(('wrong_subject', wrong))
    for rubric in ('literal', 'ink_prompt_only'):
        u.DEFAULT_CRITERIA = original_criteria if rubric == 'literal' else INK_V2_CRITERIA
        u.pairwise_note = original_note if rubric == 'literal' else (
            lambda granularity=20: original_note(granularity).replace('watercolor paintings', 'pen-and-ink illustrations'))
        judge = u.PairwiseVerifier(u.VerifierConfig(model_name=FREE_MODEL, max_concurrency=48))

        async def evaluate(name, item, folders, seed):
            output = args.out / 'scores' / rubric / (name + '.json')
            if output.exists():
                return
            valid = [folder for folder in folders if json.loads((folder / 'record.json').read_text())['valid']]
            images = [Image.open(folder / 'art.png').convert('RGB') for folder in valid]
            result = await judge.score_group(item['prompt'], images, seed=seed)
            write_json(output, dict(name=name, rubric=rubric, prompt=item['prompt'],
                images=[str(folder.relative_to(args.out)) for folder in valid], **asdict(result)))
            print(f'{rubric} {name}: {result.n_calls} calls, {result.n_truncated} failed', flush=True)

        try:
            jobs = []
            for item in setup['items']:
                for i in range(5):
                    jobs.append(evaluate(item['id'] + f'-format-pair-{i}', item,
                        [args.out / item['id'] / f'{arm}-{i:02d}' for arm in setup['formats']], 9300+i))
                folders = [args.out / item['id'] / f'p5-{i:02d}' for i in range(5)]
                # Three repeated tournaments for the first fixed brief, one for the rest.
                for repeat in range(3 if item['id'] == IDS[0] else 1):
                    jobs.append(evaluate(item['id'] + f'-p5-tournament-{repeat}', item, folders, 9400+repeat))
                for control, other in controls.get(item['id'], []):
                    jobs.append(evaluate(item['id'] + f'-control-{control}', item,
                        [anchors[item['id']], other], 9500))
            await asyncio.gather(*jobs)
        finally:
            judge._pool.shutdown(wait=True)
            judge._client.close()
        write_json(args.out / 'scores' / rubric / 'parser-health.json', dict(stats))
        for key in stats:
            stats[key] = 0
    fgr.extract_score = original_extract
    u.DEFAULT_CRITERIA, u.pairwise_note = original_criteria, original_note


def report(args, setup):
    rows = [json.loads(p.read_text()) for p in args.out.glob('train-*/*/record.json')]
    summary = dict(stage='base-model feasibility', generations={}, judges={})
    for arm in setup['formats']:
        records = [r for r in rows if r['arm'] == arm]
        summary['generations'][arm] = dict(total=len(records), valid=sum(r['valid'] for r in records),
            mean_tokens=statistics.mean(r.get('tokens', 0) for r in records) if records else None,
            failures=[dict(id=r['id'], sample=r['sample'], error=r.get('error')) for r in records if not r['valid']])
    for rubric in ('literal', 'ink_prompt_only'):
        folder = args.out / 'scores' / rubric
        reports = [json.loads(p.read_text()) for p in folder.glob('*-format-pair-*.json')]
        pairs = [r for r in reports if len(r['scores']) == 2]
        tournaments = [json.loads(p.read_text()) for p in sorted(folder.glob(IDS[0]+'-p5-tournament-*.json'))]
        winners = [max(range(len(r['scores'])), key=lambda i:r['scores'][i]) for r in tournaments if r['scores']]
        gaps = [r['scores'][1]-r['scores'][0] for r in pairs]
        summary['judges'][rubric] = dict(paired_valid_samples=len(pairs),
            p5_preferred=sum(gap>1e-9 for gap in gaps), native_preferred=sum(gap < -1e-9 for gap in gaps),
            exact_ties=sum(abs(gap)<=1e-9 for gap in gaps),
            mean_p5_minus_native=statistics.mean(gaps) if gaps else None,
            repeat_winners=winners, winner_agreement=max((winners.count(w) for w in set(winners)), default=0)/max(1,len(winners)),
            repeat_scores=[r['scores'] for r in tournaments],
            parser_health=json.loads((folder/'parser-health.json').read_text()) if (folder/'parser-health.json').exists() else None)
        control_rows=[]
        for path in sorted(folder.glob('*-control-*.json')):
            result=json.loads(path.read_text())
            by_criterion={}
            for verdict in result['verdicts']:
                direction=1 if verdict['slot_a']==0 else -1
                by_criterion.setdefault(verdict['criterion'],[]).append(
                    direction*(verdict['score_a']-verdict['score_b']))
            control_rows.append(dict(name=result['name'],failed_calls=result['n_truncated'],
                anchor_minus_control={key:statistics.mean(values) for key,values in by_criterion.items()}))
        summary['judges'][rubric]['controls']=control_rows
    write_json(args.out / 'summary.json', summary)
    print(json.dumps(summary, indent=2), flush=True)


def main():
    p=argparse.ArgumentParser()
    p.add_argument('phase', choices=['generate', 'score', 'report'])
    p.add_argument('--upstream', type=Path, default=Path('/workspace/Paint-RL'))
    p.add_argument('--out', type=Path, default=Path('art-runs/original-format-probe'))
    p.add_argument('--key-file', type=Path, default=Path('/workspace/.secrets/tinker_api_key'))
    p.add_argument('--p5-prompt', choices=['literal','ink'], default='literal')
    p.add_argument('--skip-native', action='store_true', help='reuse the separately sampled matched native arm')
    args=p.parse_args()
    os.environ['TINKER_PAINT_ASSETS_DIR']=str(args.out.resolve()/'libraries')
    upstream=upstream_modules(args.upstream)
    setup=plan(args.out,upstream,args.p5_prompt)
    if args.phase=='report':
        report(args,setup)
        return
    os.environ['TINKER_API_KEY']=args.key_file.read_text().strip()
    write_json(args.out/'preflight.json',preflight())
    asyncio.run(generate(args,upstream,setup) if args.phase=='generate' else score(args,upstream,setup))
    report(args,setup)


if __name__=='__main__':
    main()
