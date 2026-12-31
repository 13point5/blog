"""Prepare a frozen, development-only human preference packet from saved art."""
import hashlib
import json
import random
from pathlib import Path


def main():
    root = Path('/workspace/blog/art-runs')
    out = root / 'human-preferences-v1'
    if (out / 'private-manifest.json').exists():
        raise SystemExit('Packet already frozen; do not replace it after votes begin.')
    out.mkdir(exist_ok=True)
    run = root / 'sketch-art-run-001'
    themes = ['animals', 'books', 'cafes', 'desk_setups', 'flowers', 'hogwarts', 'landscapes', 'scientific_objects']
    briefs = {p['id']: p for p in json.loads((run / 'prompts.json').read_text())['train']}
    selected = []
    for theme in themes:
        for group in sorted(run.glob('step-*/*')):
            if briefs.get(group.name, {}).get('domain') != theme:
                continue
            valid = [p.parent for p in sorted(group.glob('policy-*/record.json'))
                     if json.loads(p.read_text()).get('valid') and (p.parent / 'art.png').exists()]
            if len(valid) < 2:
                continue
            selected.append(dict(key='active-' + group.name, kind='artwork', theme=theme,
                                 cohort='active_prompt_distribution', brief_id=group.name,
                                 prompt=json.loads((valid[0] / 'record.json').read_text())['prompt'],
                                 images=[str(p / 'art.png') for p in valid[:2]],
                                 source_group=str(group), completed_group=group.parent.name != 'step-0007'))
            break
        else:
            raise ValueError('No saved pair for ' + theme)
    pairs = json.loads((root / 'fresh-art-calibration-20261228/pairs.json').read_text())
    for theme in themes:
        pair = next(p for p in pairs if p['domain'] == theme and p['split'] == 'development' and p['key'].endswith('pair1'))
        selected.append(dict(key=pair['key'], kind='artwork', theme=theme,
                             cohort='explicit_simple_style_development', brief_id=pair['brief_id'],
                             prompt=pair['brief'], images=pair['images']))
    controls = json.loads((root / 'presentation-check-20261228/plan.json').read_text())['cases']
    for key in ['owl-identical', 'book-blank', 'owl-wrong-subject']:
        control = next(c for c in controls if c['key'] == key)
        selected.append(dict(key=key, kind='control', theme='books', cohort='fixed_control',
                             prompt=control['brief'], images=[str(Path('/workspace/blog/recipes/ink_rl/fixtures/art-stage-v5') / name) for name in control['files']], expected=control['expected']))
    rng = random.Random(73128)
    rng.shuffle(selected)
    assets = {}
    private, public = [], []
    for case in selected:
        order = [0, 1]
        rng.shuffle(order)
        case = dict(case, order=order)
        private.append(case)
    original = next(c for c in private if c['key'] == 'book-blank')
    # A fixed reversed repeat, not a fresh image or a retry after seeing answers.
    private.append(dict(original, key='book-blank-reverse', order=original['order'][::-1], repeat_of='book-blank'))
    for index, case in enumerate(private):
        case['id'] = hashlib.sha256(('human-preferences-v1:' + case['key']).encode()).hexdigest()[:20]
        images = []
        for side in case['order']:
            path = Path(case['images'][side])
            content = path.read_bytes()
            digest = hashlib.sha256(content).hexdigest()
            name = digest + path.suffix
            assets[name] = str(path)
            images.append('/assets/' + name)
        public.append(dict(id=case['id'], theme=case['theme'].replace('_', ' '), prompt=case['prompt'], images=images))
    assert len(public) == 20
    plan = dict(id='human-preferences-v1', kind='human_preference_development', cases=private,
                selection='First chronological group per theme with at least two valid cached drawings; first two valid candidates. One preselected pair1 per fresh development theme. No reward-based selection.',
                artwork_pairs=16, controls=3, reversed_repeats=1, themes=themes,
                training_resume_approved=False, training_updates=0, tinker_api_calls=0,
                limitations=['All preferences in this round are development labels, not held-out validation.',
                             'Fresh simplicity briefs differ from active prompts; record both cohorts separately.',
                             'Scientific-object pair uses cached ungraded outputs from interrupted step 7; no new grades are inferred.',
                             'Earlier 3/5 judge alignment failure and every failed reviewer control remain unresolved.',
                             'Human votes cannot change frozen hashes, thresholds, or the training stop latch.'])
    (out / 'private-manifest.json').write_text(json.dumps(plan, indent=2) + '\n')
    (out / 'assets.json').write_text(json.dumps(assets, indent=2) + '\n')
    packet = dict(id=plan['id'], title='Find your kind of ink', cases=public)
    (out / 'packet.json').write_text(json.dumps(packet, indent=2) + '\n')
    print(json.dumps(dict(packet=plan['id'], artwork_pairs=16, controls=3, reversed_repeats=1, assets=len(assets))))


if __name__ == '__main__':
    main()
