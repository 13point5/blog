"""Blind comparison of assistance levels, independent references and known defects."""
import argparse,asyncio,hashlib,json,os,random,shutil
from pathlib import Path
from PIL import Image
from . import art
from .panel_review import RUBRIC,chart_fixture,aggregate
from .run import write_json,preflight
from .verifier import Verifier,protocol_hash


def references(root):
    root.mkdir(parents=True,exist_ok=True)
    paths={'preview-animal':'exec-44645654-2a76-4163-b6bd-2c793787f7b3.png',
           'preview-cafe':'exec-4adfdae9-1eb7-48d6-9885-8e749ff66972.png',
           'preview-flowers':'exec-13e0f2c1-8c52-4833-9952-6a8a76ce5dc8.png'}
    for key,name in paths.items():shutil.copyfile(Path('/workspace/generated_images')/name,root/(key+'.png'))
    shutil.copyfile(chart_fixture(root),root/'preview-reward.png')
    strokes=[];labels=[]
    def path(d,width=2,fill='none'):strokes.append(dict(d=d,width=width,fill=fill))
    def label(x,y,text,size=23,anchor='start'):labels.append(dict(x=x,y=y,text=text,size=size,anchor=anchor))
    def table(x,y,w,title,rows):
        height=70+45*len(rows);path(f'M{x} {y}h{w}v{height}h{-w}Z M{x} {y+60}h{w}')
        label(x+w/2,y+40,title,29,'middle')
        for i,row in enumerate(rows):label(x+20,y+94+45*i,row)
    table(340,40,280,'User',['user_id  PK','name'])
    table(45,300,350,'Post',['post_id  PK','author_id  FK','title'])
    table(565,300,350,'Comment',['comment_id  PK','post_id  FK','user_id  FK','body'])
    # Arrowheads attach to the PK row; origins align with FK rows.
    path('M45 432H20V134H340 M340 134L329 128V140Z',1.7)
    path('M915 477H940V134H620 M620 134L631 128V140Z',1.7)
    path('M565 432H475V387H395 M395 387L406 381V393Z',1.7)
    label(75,288,'many → one',18);label(310,122,'1',18)
    label(825,288,'many → one',18);label(636,122,'1',18)
    label(520,453,'many',17,'middle');label(419,373,'1',17)
    label(480,622,'Blog relationships · arrows point to referenced keys',20,'middle')
    drawing=art.render(json.dumps(dict(viewBox='0 0 960 640',description='Blog relational schema with three exact foreign-key relationships',strokes=strokes,labels=labels)),'diagram')
    art.save(drawing,root/'preview-database')
    write_json(root/'provenance.json',dict(illustrations='Original generated reference candidates; not presumed gold or training examples',diagrams='Assistant-authored exact synthetic fixtures',sources=paths))


def prepare(source,root):
    if (root/'private-manifest.json').exists():raise ValueError('Packet is frozen')
    plan=json.loads((source/'plan.json').read_text());refs=source/'references';references(refs)
    briefs={i['brief_id']:i for i in plan['items']};cases=[]
    for key,item in briefs.items():
        candidates=[]
        for level in range(3):
            for index in range(2):
                folder=source/f'{key}-hint{level}'/f'base-{index:02d}'
                record=json.loads((folder/'record.json').read_text());path=folder/'art.png'
                if not record['valid']:
                    path=root/'invalid'/f'{key}-{level}-{index}.png';path.parent.mkdir(parents=True,exist_ok=True)
                    Image.new('RGB',(960,640),'#f9f5eb').save(path)
                candidates.append(dict(path=str(path.resolve()),valid=record['valid'],level=level,sample=index))
        candidates.append(dict(path=str((refs/(key+'.png')).resolve()),valid=True,level='reference',sample=0))
        for n,(a,b) in enumerate([(0,2),(2,4),(0,4),(1,5),(4,6),(5,6)]):
            cases.append(dict(key=f'{key}-pair{n}',brief=item['judging_prompt'],brief_id=key,kind='sample',
                split='validation' if key in plan['validation_briefs'] else 'development',
                images=[candidates[a]['path'],candidates[b]['path']],candidates=[candidates[a],candidates[b]],expected=None))
    brief=briefs['preview-reward']['judging_prompt'];correct=refs/'preview-reward.png';wrong=chart_fixture(refs,True)
    blank=refs/'blank.png';Image.new('RGB',(960,640),'#f9f5eb').save(blank)
    for name,pair,answer in [('data',[correct,wrong],0),('blank',[correct,blank],0),('identical',[correct,correct],'tie')]:
        cases.append(dict(key='control-'+name,kind='control',brief=brief,images=[str(p.resolve()) for p in pair],expected=answer))
    cases.append(dict(cases[0],key='repeat-order',kind='repeat',repeat_of=cases[0]['key']))
    write_packets(source,root,cases)


def write_packets(source,root,cases):
    manifest=dict(rubric=RUBRIC,source=str(source.resolve()),reviewers={},cases=cases)
    for reviewer,seed in [('a',56271),('b',99204)]:
        rng=random.Random(seed);ordered=list(cases);rng.shuffle(ordered);entries=[];mapping={};original_swap=rng.randrange(2)
        for index,case in enumerate(ordered):
            swap=rng.randrange(2)
            if case['key']==cases[0]['key']:swap=original_swap
            if case['kind']=='repeat':swap=1-original_swap
            order=[1,0] if swap else [0,1];identifier=f'case-{index+1:02d}';paths=[]
            for position,src in zip(('A','B'),order):
                path=root/f'reviewer-{reviewer}'/f'{identifier}-{position}.png';path.parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(case['images'][src],path);paths.append(str(path.resolve()))
            entries.append(dict(case_id=identifier,brief=case['brief'],image_a=paths[0],image_b=paths[1]))
            mapping[identifier]=dict(key=case['key'],kind=case['kind'],order=order,expected=case['expected'],repeat_of=case.get('repeat_of'))
        write_json(root/f'reviewer-{reviewer}'/'packet.json',dict(rubric=RUBRIC,cases=entries,
            output_format=dict(reviewer=reviewer,reviews=[dict(case_id='case-01',scores_a=dict.fromkeys(RUBRIC['dimensions'],0),scores_b=dict.fromkeys(RUBRIC['dimensions'],0),correctness_a='pass|minor_issue|major_error|not_applicable',correctness_b='pass|minor_issue|major_error|not_applicable',layout_issues_a=[],layout_issues_b=[],choice='A|B|tie|abstain',confidence='high|medium|low',evidence=['One or two concise visible facts'])])))
        manifest['reviewers'][reviewer]=mapping
    write_json(root/'private-manifest.json',manifest)
    print(f'Prepared {len(cases)} cases for each of two independent reviewers')


async def compare(source,root,out,protocol='openverify-broad-v4'):
    preflight();judge=Verifier(32,repeats=2,protocol=protocol)
    manifest=json.loads((root/'private-manifest.json').read_text())
    async def one(case):
        path=out/'pairs'/(case['key']+'.json')
        if path.exists():return json.loads(path.read_text())
        valid=[c['valid'] for c in case['candidates']]
        if all(valid):
            scores,verdicts=await judge.score(case['brief'],[Path(p).read_bytes() for p in case['images']])
            rewards=[.1+.9*s for s in scores]
        else:rewards=[.1 if v else 0 for v in valid];verdicts=[]
        gap=rewards[0]-rewards[1];choice='tie' if abs(gap)<=.02 else (0 if gap>0 else 1)
        row=dict(key=case['key'],brief_id=case['brief_id'],split=case['split'],rewards=rewards,choice=choice,
                 valid=valid,candidate_levels=[c['level'] for c in case['candidates']],verdicts=verdicts)
        write_json(path,row);return row
    try:
        rows=await asyncio.gather(*(one(c) for c in manifest['cases'] if c['kind']=='sample'))
        write_json(out/'api.json',dict(protocol=judge.protocol,prompt_hash=protocol_hash(judge.protocol),rows=rows,
            calls=judge.request_count,rejected_grades=judge.rejected_grades,training_updates=0))
    finally:judge.close()


def report(source,root,out):
    panel=aggregate(root);api=json.loads((out/'api.json').read_text());plan=json.loads((source/'analysis-plan.json').read_text())
    consensus=[];disagreement=[];near_ties=[];raw_consensus=[]
    for row in api['rows']:
        a=panel['reviews']['a'][row['key']];b=panel['reviews']['b'][row['key']]
        # Invalid outputs are format controls; they cannot inflate visual discrimination.
        if not all(row['valid']) or a['choice'] not in (0,1) or a['choice']!=b['choice']:continue
        item=dict(key=row['key'],split=row['split'],panel_choice=a['choice'],api_choice=row['choice'],agreement=a['choice']==row['choice'])
        raw_consensus.append(item)
        gaps=[abs(v['candidates'][0]['weighted_score']-v['candidates'][1]['weighted_score']) for v in (a,b)]
        if min(gaps)<=plan['panel_tie_threshold']+1e-9:
            near_ties.append(dict(item,reviewer_score_gaps=gaps));continue
        consensus.append(dict(item,reviewer_score_gaps=gaps))
        if not item['agreement']:disagreement.append(item)
    checks={k:v['controls_correct']==v['controls_total'] and v['order_consistent'] for k,v in panel['reviewer_checks'].items()}
    gate=plan['gate'];agreement=sum(r['agreement'] for r in consensus)/max(1,len(consensus))
    by_split={s:dict(pairs=sum(r['split']==s for r in consensus),correct=sum(r['agreement'] for r in consensus if r['split']==s)) for s in ('development','validation')}
    rejection=api['rejected_grades']/max(1,api['calls']);passed=all(checks.values()) and len(consensus)>=gate['minimum_reviewer_consensus_pairs'] and agreement>=gate['minimum_api_consensus_agreement'] and rejection<=gate['maximum_rejected_grade_fraction']
    # Keep the held-aside validation informative as well as the predeclared pooled gate.
    validation=by_split['validation'];passed=passed and validation['pairs']>=3 and validation['correct']/validation['pairs']>=.8
    records=[json.loads(p.read_text()) for p in source.glob('*/base-*/record.json')]
    levels={str(level):dict(attempts=sum(r['hint_level']==level for r in records),valid=sum(r['valid'] for r in records if r['hint_level']==level)) for level in range(3)}
    result=dict(passed=passed,protocol=api['protocol'],prompt_hash=api['prompt_hash'],consensus_pairs=len(consensus),
                agreement=agreement,by_split=by_split,reviewer_checks=panel['reviewer_checks'],disagreements=disagreement,
                controls_pass=all(checks.values()),raw_consensus_pairs=len(raw_consensus),
                raw_choice_agreement=sum(r['agreement'] for r in raw_consensus)/max(1,len(raw_consensus)),
                panel_tie_threshold=plan['panel_tie_threshold'],near_ties=near_ties,rejected_fraction=rejection,api_calls=api['calls'],validity_by_hint=levels,
                generation_prompt_hash=hashlib.sha256(json.dumps(json.loads((source/'plan.json').read_text())['system_prompts'],sort_keys=True).encode()).hexdigest(),
                comparisons=consensus,note='Small blinded screen, not proof of human taste alignment. References are comparison candidates, never automatic gold. Hints are not quality labels. Validation held aside from prompt changes.')
    write_json(out/'report.json',result);print(json.dumps(result,indent=2))


def main():
    p=argparse.ArgumentParser();p.add_argument('command',choices=['prepare','compare','report']);p.add_argument('--protocol',default='openverify-broad-v4');p.add_argument('--source',type=Path,default=Path('art-runs/hint-calibration-v1'));p.add_argument('--panel',type=Path,default=Path('art-runs/hint-panel-v1'));p.add_argument('--out',type=Path,default=Path('art-runs/hint-results-v1'));args=p.parse_args()
    if args.command=='prepare':prepare(args.source,args.panel)
    elif args.command=='report':report(args.source,args.panel,args.out)
    else:
        os.environ['TINKER_API_KEY']=Path('/workspace/.secrets/tinker_api_key').read_text().strip();asyncio.run(compare(args.source,args.panel,args.out,args.protocol))
if __name__=='__main__':main()
