"""Blinded review packets and agreement checks for active-session subagents.

This prepares files; it does not claim to expose an unattended model API.
Reviewers see pixels and briefs, never checkpoint identities or expected answers.
"""
from __future__ import annotations
import argparse
import json
import math
import random
import shutil
from pathlib import Path
from . import art
from .run import write_json

LAYOUT_ISSUES = ('text_outside_container','text_overlap','connector_through_text',
                 'clipped_text','ambiguous_connection','unreadable_text')
RUBRIC = dict(
    version=2,
    dimensions={'fidelity':.40,'clarity':.25,'craft':.20,'composition':.15},
    score_scale='0 absent/unusable, 1 severe failures, 2 substantial defects, 3 adequate, 4 strong, 5 fully convincing',
    instructions=[
        'Inspect the rendered images against the complete supplied brief at normal size.',
        'Technical data, units, equations, labels, connections and arrow directions must be correct.',
        'Check text containment and inner padding, text-text overlap, arrows or lines through labels, clipping, readability and attachment to the correct node or row.',
        'Flag observed layout defects in layout_issues_a/b; use an empty list only when none is observed. Allowed flags: '+', '.join(LAYOUT_ISSUES)+'.',
        'A meaning-obscuring overlap or clipping is a major communication failure and clarity must be at most 2; decorative polish cannot compensate.',
        'A consequential technical error cannot be compensated by decorative polish. Flag it explicitly.',
        'For illustrations assess subjects, relationships, natural proportions, atmosphere and requested ink style.',
        'Do not reward complexity, thickness, or a presumed model or format by itself.',
        'Choose A, B, tie or abstain. Do not force a difference you cannot support.',
        'Return only scores, choice, confidence and one or two concise visible-evidence notes; no private reasoning.',
        'Do not read other reviewers, private manifests, original source files, or previous experiment results.'])


def chart_fixture(root, wrong=False):
    x=[0,100,200,300,400];train=[.1,.35,.62,.8,.9];held=[.1,.28,.49,.6,.98 if wrong else .58]
    def curve(values):return ' '.join(('M' if i==0 else 'L')+f'{120+step*1.8} {520-value*400}' for i,(step,value) in enumerate(zip(x,values)))
    strokes=[{'d':'M120 120V520H840','width':2},
             {'d':curve(train),'width':2.6}, {'d':curve(held),'width':2.6,'dash':[9,6]}]
    labels=[{'x':480,'y':55,'text':'Reward through training','size':30,'anchor':'middle'},
            {'x':480,'y':590,'text':'Update','size':25,'anchor':'middle'},
            {'x':45,'y':320,'text':'Mean reward','size':25,'anchor':'middle','rotate':-90},
            {'x':175,'y':95,'text':'Training — solid','size':21},
            {'x':485,'y':95,'text':'Held-out — dashed','size':21},
            {'x':480,'y':625,'text':'Synthetic example data','size':18,'anchor':'middle'}]
    for value in x:labels.append({'x':120+value*1.8,'y':555,'text':str(value),'size':22,'anchor':'middle'})
    for value in [0,.2,.4,.6,.8,1]:labels.append({'x':100,'y':527-value*400,'text':str(value),'size':21,'anchor':'end'})
    for values in [train,held]:
        for step,value in zip(x,values):
            px,py=120+step*1.8,520-value*400
            strokes.append({'d':f'M{px-3} {py}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0','fill':'#211f1c','width':1})
    drawing=art.render(json.dumps(dict(viewBox='0 0 960 640',description='Synthetic reward plot',strokes=strokes,labels=labels)),'diagram')
    stem=root/('chart-wrong' if wrong else 'chart-correct');art.save(drawing,stem)
    return stem.with_suffix('.png')


def prepare(source,root):
    if (root/'private-manifest.json').exists():
        raise ValueError('Choose a fresh packet directory; never reshuffle a scored packet')
    plan=json.loads((source/'plan.json').read_text())
    cases=[]
    for item in plan['items']:
        paths=[]
        for i in range(2):
            folder=source/item['id']/f'base-{i:02d}'
            record=json.loads((folder/'record.json').read_text())
            if not record['valid']:
                # Invalid generation is retained as an unrendered candidate, not resampled.
                from PIL import Image
                path=root/'fixtures'/f'{item["id"]}-{i}-blank.png';path.parent.mkdir(parents=True,exist_ok=True)
                Image.new('RGB',(960,640),'#f9f5eb').save(path)
            else:path=folder/'art.png'
            paths.append(path)
        cases.append(dict(key=item['id'],kind='sample',brief=item['prompt'],images=paths,expected=None))
    fixtures=root/'fixtures';fixtures.mkdir(parents=True,exist_ok=True)
    correct=chart_fixture(fixtures);wrong=chart_fixture(fixtures,True)
    brief=next(item['prompt'] for item in plan['items'] if item['id']=='preview-reward')
    cases.append(dict(key='control-data',kind='control',brief=brief,images=[correct,wrong],expected=0))
    from PIL import Image
    blank=fixtures/'blank.png';Image.new('RGB',(960,640),'#f9f5eb').save(blank)
    cases.append(dict(key='control-blank',kind='control',brief=brief,images=[correct,blank],expected=0))
    cases.append(dict(key='control-identical',kind='control',brief=brief,images=[correct,correct],expected='tie'))
    duplicate=dict(cases[0],key='repeat-order',kind='repeat',repeat_of=cases[0]['key'])
    cases.append(duplicate)
    manifest=dict(rubric=RUBRIC,source=str(source.resolve()),reviewers={})
    for reviewer,seed in [('a',48120),('b',87231)]:
        rng=random.Random(seed);ordered=list(cases);rng.shuffle(ordered);entries=[];mapping={}
        # Force opposite ordering for the duplicated comparison within each packet.
        original_swap=rng.randrange(2)
        for index,case in enumerate(ordered):
            swap=rng.randrange(2)
            if case['key']==cases[0]['key']:swap=original_swap
            if case['kind']=='repeat':swap=1-original_swap
            order=[1,0] if swap else [0,1]
            identifier=f'case-{index+1:02d}'
            paths=[]
            for position,source_index in zip(('A','B'),order):
                path=root/f'reviewer-{reviewer}'/f'{identifier}-{position}.png';path.parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(case['images'][source_index],path);paths.append(str(path.resolve()))
            entries.append(dict(case_id=identifier,brief=case['brief'],image_a=paths[0],image_b=paths[1]))
            mapping[identifier]=dict(key=case['key'],kind=case['kind'],order=order,expected=case['expected'],repeat_of=case.get('repeat_of'))
        write_json(root/f'reviewer-{reviewer}'/'packet.json',dict(rubric=RUBRIC,cases=entries,
            output_format={'reviewer':reviewer,'reviews':[{'case_id':'case-01','scores_a':{'fidelity':0,'clarity':0,'craft':0,'composition':0},'scores_b':{'fidelity':0,'clarity':0,'craft':0,'composition':0},'correctness_a':'pass|minor_issue|major_error|not_applicable','correctness_b':'pass|minor_issue|major_error|not_applicable','layout_issues_a':[],'layout_issues_b':[],'choice':'A|B|tie|abstain','confidence':'high|medium|low','evidence':['one or two concise visible facts']}]}))
        manifest['reviewers'][reviewer]=mapping
    write_json(root/'private-manifest.json',manifest)
    print(json.dumps({'packets':[str((root/f'reviewer-{r}'/'packet.json').resolve()) for r in ('a','b')],'cases_per_reviewer':len(cases)}))


def aggregate(root):
    manifest=json.loads((root/'private-manifest.json').read_text());decoded={};health={}
    for reviewer,mapping in manifest['reviewers'].items():
        result=json.loads((root/f'reviewer-{reviewer}'/'review.json').read_text())
        rows=result['reviews']
        if len(rows)!=len(mapping) or {r['case_id'] for r in rows}!=set(mapping):
            raise ValueError('Incomplete or duplicate review cases')
        values={};correct=0;controls=0
        for row in rows:
            for key in ('scores_a','scores_b'):
                if set(row[key])!=set(RUBRIC['dimensions']) or any(type(v) not in (int,float) or not math.isfinite(v) or not 0<=v<=5 for v in row[key].values()):
                    raise ValueError('Invalid reviewer scores')
            if row['choice'] not in ('A','B','tie','abstain'):raise ValueError('Invalid preference')
            if row.get('confidence') not in ('high','medium','low'):raise ValueError('Invalid confidence')
            for key in ('correctness_a','correctness_b'):
                if row.get(key) not in ('pass','minor_issue','major_error','not_applicable'):
                    raise ValueError('Invalid correctness flag')
            for key in ('layout_issues_a','layout_issues_b'):
                if not isinstance(row.get(key),list) or any(v not in LAYOUT_ISSUES for v in row[key]):
                    raise ValueError('Missing or invalid layout inspection')
            if not isinstance(row.get('evidence'),list) or not all(isinstance(v,str) for v in row['evidence']):
                raise ValueError('Visible evidence must be a list of concise notes')
            info=mapping[row['case_id']]
            choice=info['order'][0 if row['choice']=='A' else 1] if row['choice'] in ('A','B') else row['choice']
            candidates=[None,None]
            for position,label in enumerate(('a','b')):
                scores=row['scores_'+label]
                candidates[info['order'][position]]=dict(scores=scores,correctness=row['correctness_'+label],
                    layout_issues=row['layout_issues_'+label],
                    weighted_score=sum(scores[k]*weight for k,weight in RUBRIC['dimensions'].items()))
            values[info['key']]=dict(choice=choice,confidence=row.get('confidence'),
                evidence=row.get('evidence',[]),kind=info['kind'],candidates=candidates)
            if info['kind']=='control':
                controls+=1;correct+=choice==info['expected']
        repeat=next(info for info in mapping.values() if info['kind']=='repeat')
        health[reviewer]=dict(controls_correct=correct,controls_total=controls,
            order_consistent=values['repeat-order']['choice']==values[repeat['repeat_of']]['choice'])
        decoded[reviewer]=values
    sample_keys=[key for key,value in decoded['a'].items() if value['kind']=='sample']
    disagreements=[key for key in sample_keys if decoded['a'][key]['choice']!=decoded['b'][key]['choice']]
    report=dict(kind='assistant_panel_calibration',reviewers=2,shared_model_family=True,
        training_updates=0,heldout_model_evaluation=False,sample_pairs=len(sample_keys),
        agreement_pairs=len(sample_keys)-len(disagreements),disagreements=disagreements,
        reviewer_checks=health,reviews=decoded,
        note='Two independent contexts from the same assistant family; correlated errors remain possible. Active-session review, not an unattended API service.')
    write_json(root/'summary.json',report);print(json.dumps({k:v for k,v in report.items() if k!='reviews'},indent=2))
    return report


def main():
    p=argparse.ArgumentParser();p.add_argument('command',choices=('prepare','aggregate'))
    p.add_argument('--source',type=Path,default=Path('art-runs/broad-preview-v4'))
    p.add_argument('--out',type=Path,default=Path('art-runs/broad-panel-v4'))
    args=p.parse_args()
    if args.command=='prepare':prepare(args.source,args.out)
    else:aggregate(args.out)


if __name__=='__main__':main()
