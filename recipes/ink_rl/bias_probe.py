"""Fixed-budget follow-up of a failed order-bias control; never tune thresholds."""
import argparse
import asyncio
import json
import math
import os
import statistics
from pathlib import Path
from .verifier import Verifier
from .run import preflight,write_json


async def execute(args):
    specs=json.loads((args.fixtures/'controls.json').read_text())
    spec=next(s for s in specs if s['id']==args.anchor)
    good=(args.fixtures/spec['image']).read_bytes();other=(args.fixtures/spec['blank']).read_bytes()
    reports={}
    for protocol in ('openverify-ink-v2','openverify-ink-v3'):
        judge=Verifier(12,protocol=protocol)
        async def one(criterion,order,repeat):
            async with judge.semaphore:
                scores=await asyncio.to_thread(judge.compare,spec['prompt'],
                    *( (good,other) if order==0 else (other,good) ),criterion)
            g,o=scores if order==0 else reversed(scores)
            return dict(criterion=criterion[0],order=order,repeat=repeat,good=g,other=o)
        try:
            rows=await asyncio.gather(*(one(c,o,r) for c in list(judge.criteria.items())[1:]
                for o in (0,1) for r in range(8)))
            measurements={}
            for criterion in list(judge.criteria)[1:]:
                positions=[[x['good']-x['other'] for x in rows if x['criterion']==criterion and x['order']==o] for o in (0,1)]
                effect=(statistics.mean(positions[0])-statistics.mean(positions[1]))/2
                se=math.sqrt(sum(statistics.variance(v)/len(v) for v in positions))/2
                measurements[criterion]=dict(position_effect=effect,noise_2se=2*se,
                    preference_rate=statistics.mean(x>.02 for values in positions for x in values))
            reports[protocol]=dict(measurements=measurements,rows=rows,repeats_per_position=8)
            write_json(args.out,reports);print(json.dumps({protocol:measurements}),flush=True)
        finally:judge.close()


def main():
    p=argparse.ArgumentParser();p.add_argument('--fixtures',type=Path,required=True)
    p.add_argument('--anchor',required=True);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--key-file',type=Path,required=True);args=p.parse_args()
    os.environ['TINKER_API_KEY']=args.key_file.read_text().strip();preflight();asyncio.run(execute(args))


if __name__=='__main__':main()
