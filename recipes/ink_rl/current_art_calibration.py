"""Fresh, bounded calibration of the paused artwork policy; never launches training."""
import argparse
import asyncio
import contextlib
import fcntl
import json
import os
import shutil
import statistics
import time
from pathlib import Path

import tinker
from tinker_cookbook.renderers import get_renderer
from tinker_cookbook.tokenizer_utils import get_tokenizer

from . import art, prompts
from .hint_calibration import write_packets
from .judge_audit import audit
from .panel_review import aggregate
from .run import generation_prompt_hash, preflight, rewards_for, sample, verify_checkpoint, write_json
from .sketch_probe import BRIEFS as CONTROL_BRIEFS, HINTS, STYLE
from .verifier import FREE_MODEL, Verifier, protocol_hash

PROTOCOL = 'openverify-sketch-v5'
ROOT = Path('/workspace/blog/art-runs/fresh-art-calibration-20261228')
CHECKPOINT = Path('/workspace/blog/art-runs/sketch-art-run-001/checkpoint.json')
FIXTURES = Path('/workspace/blog/recipes/ink_rl/fixtures/art-stage-v5')
BRIEFS = [
 ('animals','development','Hedgehog and watering can', 'Draw a hedgehog sniffing a shallow puddle beneath the spout of a tipped watering can. Include one curled leaf beside its front paw and two simple grass tufts. Keep the muzzle, legs and short quills recognizable.'),
 ('animals','validation','Otter and floating apple', 'Draw an otter floating on its back with a small apple held between its front paws, its tail curving into the water, two reeds near the bank and a few wide ripples. Make the paw contact and belly-up pose clear.'),
 ('flowers','development','Cyclamen on a windowsill', 'Draw a small cyclamen pot on a windowsill with exactly three swept-back flowers, heart-shaped leaves and one unopened bud. Add a narrow window frame behind the pot and leave the plant silhouette open and easy to read.'),
 ('flowers','validation','Freesia in a bottle', 'Draw a single arching freesia stem in a small glass bottle, with four trumpet-shaped flowers facing different directions and two unopened buds near the tip. Include one slender leaf and a loose ribbon beside the bottle.'),
 ('books','development','Accordion travel journal', 'Draw an accordion-fold travel journal partly unfolded across a table, with three connected upright panels, a closed cover at the left and a pencil resting in front. Suggest a tiny mountain sketch on the central panel using only a few lines.'),
 ('books','validation','Whale-tail bookend', 'Draw three upright books held by a whale-tail-shaped bookend on the right. Put a pair of round reading glasses in front and a small bookmark protruding from the middle book. Give the books distinct heights and readable, separated silhouettes.'),
 ('cafes','development','Pastry bell at the counter', 'Draw a quiet cafe counter with one croissant under a glass bell, a small espresso cup and saucer, a folded linen napkin and a simple card reading TODAY. Place the card beside the bell with clear space around its lettering.'),
 ('cafes','validation','Window service hatch', 'Draw a small cafe service hatch with an open shutter above, a cup on its narrow sill, a jar containing two spoons and a hanging sign reading OPEN. Add one planter beneath the sill; keep the sign and cup separate from surrounding lines.'),
 ('hogwarts','development','Sorting Hat on a stool', 'Draw the Sorting Hat resting on a plain three-legged stool, with its bent tip, broad uneven brim and a few folds suggesting its face. Place a wand on the floor beside the stool and a small crescent moon through an arched window behind it.'),
 ('hogwarts','validation','Owl post alcove', 'Draw an owl-post alcove at Hogwarts: one owl on a narrow perch, two sealed envelopes in a small tray beneath it, a hanging lantern and a pointed stone window. The owl should grip the perch, and the envelopes should remain distinct from the tray.'),
 ('desk_setups','development','Drafting board and lamp', 'Draw a compact drafting desk with a tilted drawing board, a pencil resting on its bottom ledge, a clip lamp attached to the top edge and a rolled sheet in a small side rack. Keep the supporting legs and lamp attachment clearly connected.'),
 ('desk_setups','validation','Portable typewriter case', 'Draw a portable typewriter sitting inside its open carrying case, a partly inserted sheet, a cup beside the case and one loose envelope in front. Show the hinged lid behind the machine and keep the keyboard and paper path recognizable.'),
 ('landscapes','development','Natural arch and tide pool', 'Draw a coastal rock arch beyond a shallow tide pool, with one small gull on a dry foreground stone and two tufts of grass near the bank. Use a few calm water contours and make it clear which stones rise above the water.'),
 ('landscapes','validation','Desert butte at dusk', 'Draw a flat-topped desert butte behind two rounded foreground boulders, a single flowering agave and a thin crescent moon. Separate the near ground from the distant butte with a simple curving contour and leave the sky mostly empty.'),
 ('scientific_objects','development','Hand lens and pressed fern', 'Draw a hand lens lying partly over a pressed fern on a plain specimen card, with a pencil and one small paper clip nearby. Include the short label FERN on the card with clear padding, away from the lens and fern contours.'),
 ('scientific_objects','validation','Prism on a stand', 'Draw a triangular glass prism on a small three-legged stand beside a narrow beam lamp and a plain screen. Show the simple objects as an airy tabletop still life; label only the prism PRISM and leave clear space around the word.'),
]
CANDIDATES = [
 dict(label='base', sampler='base', hint=0),
 dict(label='checkpoint', sampler='checkpoint', hint=0),
 dict(label='checkpoint_repeat', sampler='checkpoint', hint=0),
 dict(label='hint1', sampler='checkpoint', hint=1),
 dict(label='hint2', sampler='checkpoint', hint=2),
]
PAIRS = [[0,1],[2,4]]


def prepare(root):
    checkpoint=json.loads(CHECKPOINT.read_text())
    assert checkpoint['step']==4
    assert checkpoint['config']['generation_prompt_hash']==generation_prompt_hash()
    assert checkpoint['config']['judge_prompt_hash']==protocol_hash(PROTOCOL)
    briefs=[dict(id=f'fresh-{split}-{domain}',kind='illustration',domain=domain,
                 split=split,subject=subject,prompt=brief+STYLE)
            for domain,split,subject,brief in BRIEFS]
    existing={p['prompt'] for split in ('train','heldout') for p in prompts.dataset(split,'v5')}
    assert len({b['prompt'] for b in briefs})==16 and not existing.intersection(b['prompt'] for b in briefs)
    plan=dict(kind='fresh_current_policy_calibration',training_updates=0,model=FREE_MODEL,
              protocol=PROTOCOL,prompt_hash=protocol_hash(PROTOCOL),generation_prompt_hash=generation_prompt_hash(),
              checkpoint=checkpoint,briefs=briefs,candidates=CANDIDATES,pairs=PAIRS,
              seed=286400,max_tokens=32768,group_size=5,verifier_repeats=2,
              system_prompts={k:prompts.system_prompt(k) for k in ('illustration','diagram')},
              gate=dict(minimum_consensus_pairs=10,minimum_validation_pairs=3,
                        minimum_agreement=.8,minimum_validation_agreement=.8,
                        maximum_rejected_fraction=.01,panel_tie_threshold=.25,api_tie_threshold=.02),
              rules=['All 80 planned attempts are retained; invalid drawings are not resampled.',
                     'Score the complete five-candidate groups, matching training aggregation.',
                     'Review only the 32 prespecified pairs; hints and model identity are never quality labels.',
                     'No tuning on validation or the earlier held-out monitoring briefs.',
                     'Each short packet has at most six sample pairs, three controls and one reversed repeat.',
                     'Every reviewer must pass all controls; no replacement fishing.',
                     'This diagnostic never removes the training stop latch or authorizes technical training.'])
    path=root/'plan.json'
    if path.exists():
        if json.loads(path.read_text())!=plan:raise ValueError('Frozen calibration plan differs')
    else:write_json(path,plan)
    return plan


async def generate(root,plan):
    write_json(root/'generation-preflight.json',preflight())
    await verify_checkpoint(plan['checkpoint']['sampler_path'])
    service=tinker.ServiceClient(display_name='fresh-paused-art-calibration')
    status='errored';slots=asyncio.Semaphore(20)
    try:
        samplers={'base':await service.create_sampling_client(base_model=FREE_MODEL),
                  'checkpoint':await service.create_sampling_client(model_path=plan['checkpoint']['sampler_path'])}
        renderer=get_renderer('tml_v0',get_tokenizer(FREE_MODEL))
        async def one(n,item,c,variant):
            folder=root/'drawings'/item['id']/f'{variant["label"]}-00'
            if (folder/'record.json').exists():return
            async with slots:
                expanded={**item,'prompt':item['prompt']+HINTS[variant['hint']]}
                _,seqs,_,records=await sample(samplers[variant['sampler']],renderer,expanded,1,
                    plan['max_tokens'],plan['seed']+n*10+c,root/'drawings',variant['label'])
                for seq,(directory,record) in zip(seqs,records):
                    record.update(tokens=len(seq.tokens),judging_prompt=item['prompt'],kind=item['kind'],
                                  domain=item['domain'],split=item['split'],hint_level=variant['hint'])
                    write_json(directory/'record.json',record)
                all_records=[json.loads(p.read_text()) for p in (root/'drawings').glob('*/**/record.json')]
                write_json(root/'generation-status.json',dict(status='running',attempts=len(all_records),
                    valid=sum(r['valid'] for r in all_records),expected=80,training_updates=0,updated_at=time.time()))
        await asyncio.gather(*(one(n,b,c,v) for n,b in enumerate(plan['briefs']) for c,v in enumerate(plan['candidates'])))
        status='success'
        records=[json.loads(p.read_text()) for p in (root/'drawings').glob('*/**/record.json')]
        assert len(records)==80
        write_json(root/'generation-status.json',dict(status='complete',attempts=80,valid=sum(r['valid'] for r in records),training_updates=0,updated_at=time.time()))
    finally:
        with contextlib.suppress(Exception):await service.close(status)


def packets(root,plan):
    cases=[]
    for item in plan['briefs']:
        for index,pair in enumerate(plan['pairs']):
            dirs=[root/'drawings'/item['id']/f'{plan["candidates"][i]["label"]}-00' for i in pair]
            if not all((d/'record.json').exists() for d in dirs):
                cases.append(None)
                continue
            records=[json.loads((d/'record.json').read_text()) for d in dirs]
            cases.append(dict(key=item['id']+f'-pair{index}',kind='sample',brief=item['prompt'],
                brief_id=item['id'],split=item['split'],domain=item['domain'],pair=pair,
                valid=[r['valid'] for r in records],images=[str((d/'art.png') if r['valid'] else FIXTURES/'blank.png') for d,r in zip(dirs,records)],expected=None))
    brief=next(x['prompt'] for x in CONTROL_BRIEFS if x['id']=='sketch-book')
    controls=[dict(key='control-'+key,kind='control',brief=brief,expected=expected,
                   images=[str(FIXTURES/p) for p in images])
              for key,images,expected in [('blank',['sketch-book.png','blank.png'],0),
                  ('wrong-subject',['sketch-book.png','sketch-owl.png'],0),
                  ('identical',['sketch-book.png','sketch-book.png'],'tie')]]
    for offset in range(0,len(cases),6):
        rows=cases[offset:offset+6];out=root/'panels'/f'group-{offset//6+1}'
        if any(row is None for row in rows):continue
        if (out/'private-manifest.json').exists():continue
        write_packets(root/'drawings',out,rows+controls+[dict(rows[0],key='repeat-order',kind='repeat',repeat_of=rows[0]['key'])])
    if all(case is not None for case in cases):write_json(root/'pairs.json',cases)


async def grade(root,plan):
    if (root/'api.json').exists():
        existing=json.loads((root/'api.json').read_text())
        assert existing['protocol']==plan['protocol'] and existing['prompt_hash']==plan['prompt_hash']
        return
    if (root/'grading-preflight.json').exists():
        raise ValueError('Prior grading attempt exists without a final call ledger; preserve it for review, do not silently repeat grades')
    write_json(root/'grading-preflight.json',preflight())
    verifier=Verifier(32,repeats=2,protocol=plan['protocol'])
    slots=asyncio.Semaphore(4)
    try:
        if not (root/'api-controls.json').exists():
            await audit(verifier,FIXTURES,root/'api-controls.json')
        controls=json.loads((root/'api-controls.json').read_text())
        if not controls['passed']:raise ValueError('Fresh API controls failed; no candidate grading')
        async def one(item):
            output=root/'groups'/(item['id']+'.json')
            if output.exists():return json.loads(output.read_text())
            async with slots:
                folders=[root/'drawings'/item['id']/f'{candidate["label"]}-00' for candidate in plan['candidates']]
                deadline=time.monotonic()+1800
                while not all((d/'record.json').exists() for d in folders):
                    if time.monotonic()>deadline:raise TimeoutError('Calibration generation did not complete this group')
                    await asyncio.sleep(5)
                drawings=[];records=[]
                for candidate in plan['candidates']:
                    d=root/'drawings'/item['id']/f'{candidate["label"]}-00';r=json.loads((d/'record.json').read_text())
                    drawings.append(art.render((d/'art.json').read_text(),'illustration') if r['valid'] else None);records.append(r)
                rewards,details=await rewards_for(verifier,item['prompt'],drawings)
                paired=[c for c in details['comparisons'] if c['b'] is not None]
                bias=statistics.mean(c['scores'][0]-c['scores'][1] for c in paired) if paired else None
                result=dict(id=item['id'],split=item['split'],domain=item['domain'],valid=[r['valid'] for r in records],rewards=rewards,details=details,order_bias=bias)
                write_json(output,result)
                write_json(root/'grading-status.json',dict(status='running',groups_complete=len(list((root/'groups').glob('*.json'))),expected=16,updated_at=time.time()))
                return result
        rows=await asyncio.gather(*(one(x) for x in plan['briefs']))
        write_json(root/'api.json',dict(protocol=verifier.protocol,prompt_hash=protocol_hash(verifier.protocol),groups=rows,
            calls=verifier.request_count,rejected_grades=verifier.rejected_grades,training_updates=0))
        write_json(root/'grading-status.json',dict(status='complete',groups_complete=len(rows),expected=16,updated_at=time.time()))
    finally:verifier.close()


def review_gate(comparisons,reviewers,controls,calls,rejected,gate):
    validation=[r for r in comparisons if r['split']=='validation']
    agreement=sum(r['agreement'] for r in comparisons)/max(1,len(comparisons))
    validation_agreement=sum(r['agreement'] for r in validation)/max(1,len(validation))
    checks=dict(
        reviewers=bool(reviewers) and all(r['controls_correct']==r['controls_total']==3 and r['order_consistent'] for r in reviewers.values()),
        api_controls=controls.get('passed') is True,
        sample_size=len(comparisons)>=gate['minimum_consensus_pairs'],
        overall_agreement=agreement>=gate['minimum_agreement'],
        validation_size=len(validation)>=gate['minimum_validation_pairs'],
        validation_agreement=validation_agreement>=gate['minimum_validation_agreement'],
        grade_format=calls>=120 and 0<=rejected/max(1,calls)<=gate['maximum_rejected_fraction'])
    return dict(passed=all(checks.values()),checks=checks,consensus_pairs=len(comparisons),
                agreement=agreement,validation_pairs=len(validation),validation_agreement=validation_agreement)


def report(root,plan):
    api=json.loads((root/'api.json').read_text());controls=json.loads((root/'api-controls.json').read_text())
    assert api['protocol']==plan['protocol'] and api['prompt_hash']==plan['prompt_hash']==protocol_hash(PROTOCOL)
    assert controls['passed'] and controls['prompt_hash']==plan['prompt_hash']
    groups={r['id']:r for r in api['groups']};reviews={};reviewers={}
    for directory in sorted((root/'panels').glob('group-*')):
        panel=aggregate(directory)
        for name,health in panel['reviewer_checks'].items():reviewers[directory.name+'-'+name]=health
        manifest=json.loads((directory/'private-manifest.json').read_text())
        for case in manifest['cases']:
            if case['kind']!='sample':continue
            assert case['key'] not in reviews
            reviews[case['key']]=(case,panel['reviews']['a'][case['key']],panel['reviews']['b'][case['key']])
    cases=json.loads((root/'pairs.json').read_text());assert len(cases)==len(reviews)==32
    comparisons=[];near=[];excluded=[];all_rows=[]
    for case in cases:
        _,a,b=reviews[case['key']];group=groups[case['brief_id']];pair=case['pair']
        scores=[group['rewards'][i] for i in pair];gap=scores[1]-scores[0]
        choice='tie' if abs(gap)<=plan['gate']['api_tie_threshold'] else int(gap>0)
        margins=[abs(v['candidates'][0]['weighted_score']-v['candidates'][1]['weighted_score']) for v in (a,b)]
        row=dict(key=case['key'],brief_id=case['brief_id'],split=case['split'],domain=case['domain'],
                 valid=case['valid'],panel_choices=[a['choice'],b['choice']],api_choice=choice,
                 rewards=scores,reviewer_score_gaps=margins,evidence={'a':a['evidence'],'b':b['evidence']})
        all_rows.append(row)
        if not all(case['valid']):excluded.append(dict(key=case['key'],reason='invalid candidate'));continue
        if a['choice'] not in (0,1) or a['choice']!=b['choice']:
            excluded.append(dict(key=case['key'],reason='no directional reviewer consensus'));continue
        if min(margins)<=plan['gate']['panel_tie_threshold']+1e-9:near.append(row);continue
        comparisons.append(dict(row,panel_choice=a['choice'],agreement=choice==a['choice']))
    decision=review_gate(comparisons,reviewers,controls,api['calls'],api['rejected_grades'],plan['gate'])
    batches=[]
    for start in range(0,len(api['groups']),4):
        rows=[r for g in api['groups'][start:start+4] for r in g['details']['comparisons'] if r['b'] is not None]
        batches.append(statistics.mean(r['scores'][0]-r['scores'][1] for r in rows) if rows else None)
    decision['checks']['runtime_position_bias']=all(x is not None and abs(x)<=.15 for x in batches)
    decision['passed']=all(decision['checks'].values())
    result=dict(**decision,kind='fresh_current_policy_diagnostic',protocol=plan['protocol'],
                prompt_hash=plan['prompt_hash'],generation_prompt_hash=plan['generation_prompt_hash'],
                training_updates=0,reviewer_checks=reviewers,api_calls=api['calls'],
                rejected_fraction=api['rejected_grades']/max(1,api['calls']),
                by_split={s:dict(pairs=sum(r['split']==s for r in comparisons),correct=sum(r['split']==s and r['agreement'] for r in comparisons)) for s in ('development','validation')},
                comparisons=comparisons,disagreements=[r for r in comparisons if not r['agreement']],
                near_ties=near,excluded=excluded,all_pairs=all_rows,
                note='Fresh diagnostic; the earlier failed held-out alignment check remains recorded. No automatic resume, judge changes, threshold changes or technical-scope approval.',
                runtime_batch_order_bias=batches,checked_at=time.time())
    write_json(root/'report.json',result)
    print(json.dumps({k:v for k,v in result.items() if k not in ('all_pairs','comparisons','near_ties','disagreements')},indent=2))
    return result


def main():
    p=argparse.ArgumentParser();p.add_argument('command',choices=['prepare','generate','packets','grade','report']);p.add_argument('--root',type=Path,default=ROOT);args=p.parse_args()
    args.root.mkdir(parents=True,exist_ok=True)
    with (args.root/(args.command+'.lock')).open('w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        plan=prepare(args.root)
        if args.command in ('generate','grade'):
            assert (Path('/workspace/blog/art-runs')/'full-stop.json').exists(), 'Calibration requires paused training'
            os.environ['TINKER_API_KEY']=Path('/workspace/.secrets/tinker_api_key').read_text().strip()
            asyncio.run(generate(args.root,plan) if args.command=='generate' else grade(args.root,plan))
        elif args.command=='packets':packets(args.root,plan)
        elif args.command=='report':report(args.root,plan)


if __name__=='__main__':main()
