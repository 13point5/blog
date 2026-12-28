"""Compare a frozen API judge with blind assistant preferences; no training."""
import argparse,asyncio,json,os
from pathlib import Path
from . import art
from .run import rewards_for,write_json,preflight
from .verifier import Verifier,protocol_hash

async def run(args):
    preflight();judge=Verifier(32,repeats=2,protocol='openverify-broad-v4')
    plan=json.loads((args.source/'plan.json').read_text());panel=json.loads((args.panel/'summary.json').read_text())
    async def one(item):
        drawings=[]
        for i in range(2):
            folder=args.source/item['id']/f'base-{i:02d}'
            record=json.loads((folder/'record.json').read_text())
            drawings.append(art.render((folder/'art.json').read_text(),item['kind']) if record['valid'] else None)
        rewards,verdicts=await rewards_for(judge,item['prompt'],drawings)
        gap=rewards[0]-rewards[1];choice='tie' if abs(gap)<=.02 else 0 if gap>0 else 1
        reviewers={k:panel['reviews'][k][item['id']]['choice'] for k in ('a','b')}
        return dict(id=item['id'],rewards=rewards,choice=choice,panel=reviewers,
                    agreement={k:v==choice for k,v in reviewers.items()},verdicts=verdicts)
    try:
        rows=await asyncio.gather(*(one(item) for item in plan['items']))
        report=dict(protocol=judge.protocol,prompt_hash=protocol_hash(judge.protocol),training_updates=0,
            pairs=len(rows),calls=judge.request_count,rejected_grades=judge.rejected_grades,
            agreement={key:sum(r['agreement'][key] for r in rows) for key in ('a','b')},
            note='Small preview calibration, not held-out model evaluation. Ties use a predeclared absolute reward gap <=0.02. Same-family reviewers can share errors.',rows=rows)
        write_json(args.out,report);print(json.dumps({k:v for k,v in report.items() if k!='rows'},indent=2))
    finally:judge.close()

def main():
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--panel',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--key-file',type=Path,default=Path('/workspace/.secrets/tinker_api_key'));args=p.parse_args()
    os.environ['TINKER_API_KEY']=args.key_file.read_text().strip();asyncio.run(run(args))
if __name__=='__main__':main()
