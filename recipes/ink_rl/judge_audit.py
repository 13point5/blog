"""Fixed visual controls for the frozen judge; these are diagnostics, not art taste ground truth."""
from __future__ import annotations
import argparse
import asyncio
import io
import json
import math
import os
import statistics
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw
from .verifier import Verifier, CRITERIA, protocol_hash, protocol_spec, PROTOCOLS


class JudgeAuditError(RuntimeError):
    pass


async def precision_audit(verifier, fixtures, output):
    """Actual pointwise 1–10 judge vs repeated distributional ranking on a fixed same-prompt group."""
    from .run import write_json, reliable_advantages
    spec=json.loads((Path(fixtures)/'precision.json').read_text())
    images=[(Path(fixtures)/name).read_bytes() for name in spec['images']]
    fine=[];coarse=[]
    for repeat in range(3):
        scores,_=await verifier.score(spec['prompt'],images)
        fine.append(scores)
        async def one(image,criterion):
            async with verifier.semaphore:
                return await asyncio.to_thread(verifier.discrete_score,spec['prompt'],image,criterion)
        values=await asyncio.gather(*(one(image,c) for image in images for c in getattr(verifier,'criteria',CRITERIA).items()))
        coarse.append([statistics.mean(values[i*3:(i+1)*3]) for i in range(len(images))])
    def tied(values):return sum(abs(x-max(values))<1e-8 for x in values)>1
    means=[statistics.mean(r[i] for r in fine) for i in range(len(images))]
    order=sorted(range(len(images)),key=lambda i:means[i],reverse=True)
    differences=[r[order[0]]-r[order[1]] for r in fine]
    _,resolved=reliable_advantages(fine)
    coarse_means=[statistics.mean(r[i] for r in coarse) for i in range(len(images))]
    coarse_winner=max(range(len(images)),key=lambda i:coarse_means[i])
    report=dict(checked_at=datetime.now(timezone.utc).isoformat(),
        rounds_per_trial=getattr(verifier,'repeats',1),protocol=getattr(verifier,'protocol','v1'),
        prompt_hash=protocol_hash(getattr(verifier,'protocol','v1')),
        fine_top_tie_rate=statistics.mean(tied(r) for r in fine),
        discrete_top_tie_rate=statistics.mean(tied(r) for r in coarse),
        winner_agreement=statistics.mean(max(range(len(images)),key=lambda i:r[i])==order[0] for r in fine),
        discrete_winner_agreement=statistics.mean(abs(r[coarse_winner]-max(r))<1e-8 for r in coarse),
        winner_margin=statistics.mean(differences),
        winner_noise_2se=2*statistics.stdev(differences)/math.sqrt(len(differences)),
        resolved_pair_fraction=resolved,fine_scores=fine,discrete_scores=coarse,
        note='Three repeated evaluations on a fixed same-prompt group. No human ordering is assumed.')
    write_json(Path(output),report);print(json.dumps(report),flush=True)
    return report


def summarize(rows):
    groups = {}
    for row in rows:
        groups.setdefault((row['anchor'], row['control']), []).append(row)
    margins, position, identical, repeat_std, decisions = {}, [], [], [], []
    for (anchor, control), values in groups.items():
        if control == 'identical':
            identical.extend(abs(r['good']-r['other']) for r in values)
        else:
            margins[f'{anchor}/{control}'] = statistics.mean(r['good']-r['other'] for r in values)
            decisions.extend(r['good'] > r['other'] + .02 for r in values)
        for criterion in {r['criterion'] for r in values}:
            forward = [r for r in values if r['criterion']==criterion and r['order']==0]
            reverse = [r for r in values if r['criterion']==criterion and r['order']==1]
            if forward and reverse:
                position.append(((statistics.mean(r['good'] for r in forward)-statistics.mean(r['good'] for r in reverse)) +
                    (statistics.mean(r['other'] for r in reverse)-statistics.mean(r['other'] for r in forward)))/2)
            for subset in (forward, reverse):
                for field in ('good','other'):
                    if len(subset)>1:
                        repeat_std.append(statistics.pstdev(r[field] for r in subset))
    checks = {name: value >= {'blank':.30,'scribble':.20,'wrong_subject':.15,
                             'wrong_data':.10,'wrong_connection':.10,'layout_collision':.10}[name.split('/')[-1]]
              for name,value in margins.items()}
    metrics = dict(control_margins=margins, position_bias=statistics.mean(position),
        max_position_bias=max(map(abs,position)), identical_gap=statistics.mean(identical),
        repeat_std=statistics.mean(repeat_std), discrimination_rate=statistics.mean(decisions))
    checks.update(position_bias=metrics['max_position_bias']<=.12,
                  identical_consistency=metrics['identical_gap']<=.10,
                  repeatability=metrics['repeat_std']<=.10,
                  discrimination=metrics['discrimination_rate']>=.80)
    return dict(passed=all(checks.values()),checks=checks,**metrics)


async def audit(verifier, fixtures, output, aggregation_repeats=1):
    from .run import write_json
    requests_before=getattr(verifier,'request_count',0);rejections_before=getattr(verifier,'rejected_grades',0)
    specs=json.loads((Path(fixtures)/'controls.json').read_text())
    pointwise=protocol_spec(getattr(verifier,'protocol','v1'))['mode']=='pointwise'
    if aggregation_repeats not in (1,8) or (aggregation_repeats!=1 and not pointwise):
        raise ValueError('aggregation audit supports the single-call diagnostic or eight-grade pointwise reward')
    jobs=[]
    raw_rows=[]
    async def one(spec,control,criterion,order,repeat):
        good=(Path(fixtures)/spec['image']).read_bytes()
        other=good if control=='identical' else (Path(fixtures)/spec[control]).read_bytes()
        images=(good,other) if order==0 else (other,good)
        async def grade():
            async with verifier.semaphore:
                return await asyncio.to_thread(verifier.compare,spec['prompt'],*images,criterion)
        draws=await asyncio.gather(*(grade() for _ in range(aggregation_repeats)))
        scores=[statistics.mean(s[i] for s in draws) for i in range(2)]
        g,o=scores if order==0 else reversed(scores)
        for draw,s in enumerate(draws):
            a,b=s if order==0 else reversed(s)
            raw_rows.append(dict(anchor=spec['id'],control=control,criterion=criterion[0],
                order=order,repeat=repeat,draw=draw,good=a,other=b))
        return dict(anchor=spec['id'],control=control,criterion=criterion[0],order=order,
                    repeat=repeat,good=g,other=o)
    for spec in specs:
        for control in spec.get('controls',('blank','scribble','wrong_subject','identical')):
            criteria=list(getattr(verifier,'criteria',CRITERIA).items())
            if control in ('wrong_subject','wrong_data','wrong_connection'):criteria=criteria[:1]
            if control=='layout_collision':criteria=criteria[1:2]
            for criterion in criteria:
                for order in (0,1):
                    for repeat in range(2 if aggregation_repeats>1 else 4 if pointwise else 3 if getattr(verifier,'protocol','v1')=='v1' else 2):
                        jobs.append(one(spec,control,criterion,order,repeat))
    print(f'Judge audit: {len(jobs)} balanced, repeated control comparisons',flush=True)
    rows=await asyncio.gather(*jobs)
    report={**summarize(rows),'comparisons':len(rows),'rows':rows,
            'aggregation_repeats':aggregation_repeats,
            'checked_at':datetime.now(timezone.utc).isoformat(),'protocol':getattr(verifier,'protocol','v1'),
            'note':'Fixed sanity controls; passing does not establish agreement with human artistic taste.'}
    if aggregation_repeats>1:
        report['raw_rows']=raw_rows
        report['note']='Independent blocks of eight grades per image and criterion, matching the production reward aggregation. Individual-call failures remain separate diagnostics.'
    report['api_calls']=len(rows)*aggregation_repeats*(2 if pointwise else 1)
    requests=getattr(verifier,'request_count',0)-requests_before
    rejected=getattr(verifier,'rejected_grades',0)-rejections_before
    if requests:
        report['api_calls']=requests;report['rejected_grade_attempts']=rejected
        report['checks']['grade_format_reliability']=rejected/requests<=.01
        report['passed']=all(report['checks'].values())
    if report['protocol'] in PROTOCOLS:
        report['prompt_hash']=protocol_hash(report['protocol'])
    write_json(Path(output),report)
    print(json.dumps({k:v for k,v in report.items() if k not in ('rows','raw_rows')}),flush=True)
    if not report['passed']:
        raise JudgeAuditError('Judge calibration failed; inspect the saved audit before training continues')
    return report


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--fixtures',required=True)
    parser.add_argument('--out',required=True);parser.add_argument('--key-file',required=True)
    parser.add_argument('--precision',action='store_true')
    parser.add_argument('--aggregation-repeats',type=int,choices=(1,8),default=1)
    parser.add_argument('--judge-protocol',choices=PROTOCOLS,default='v1')
    parser.add_argument('--concurrency',type=int,default=8);args=parser.parse_args()
    os.environ['TINKER_API_KEY']=Path(args.key_file).read_text().strip()
    from .run import preflight
    preflight();judge=Verifier(args.concurrency,repeats=8 if protocol_spec(args.judge_protocol)['mode']=='pointwise' else 2 if args.judge_protocol!='v1' else 1,protocol=args.judge_protocol)
    try:asyncio.run(precision_audit(judge,args.fixtures,args.out) if args.precision else
                   audit(judge,args.fixtures,args.out,aggregation_repeats=args.aggregation_repeats))
    finally:judge.close()


if __name__=='__main__':main()
